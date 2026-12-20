import {configured} from "./provider.ts";
import { z } from "zod";
import { one, all, write, check, team, code } from "./db.ts";
import { modes, skills, roles, zones, type EventSpec } from "../shared.ts";
const word = z.string().trim().min(1).max(80),
  sentence = z.string().trim().min(1).max(800),
  id = z.int().positive();
const choice = z.object({
  label: word,
  result: sentence,
  money: z.int().min(-10000).max(10000),
  energy: z.int().min(-100).max(100),
  rep: z.int().min(-50).max(50),
  hours: id.max(72),
  skill: z.enum(skills),
});
export const mission = z.object({
  title: word,
  zone: z.enum(zones),
  category: word,
  difficulty: z.enum(modes),
  xp: id.max(500),
  hours: id.max(168),
  requires: z.int().nonnegative(),
  story: sentence,
  twist: sentence,
  choices: z.array(choice).min(2).max(5),
  responses: z.array(choice).min(2).max(5),
  clues: z.array(word).length(4).or(z.tuple([])),
  ally: z.boolean().optional(),
  evidence: z.record(word, sentence).optional(),
});
const event = z.object({
  name: word,
  description: sentence,
  start: z.iso.datetime(),
  end: z.iso.datetime(),
  mode: z.enum(["Solo", "Team", "Mixed"]),
  difficulty: z.enum(modes),
  capacity: id.max(5000),
  size: id.max(4),
  missions: z.array(id).min(1).max(100),
});
export async function manage(
  uid: number,
  admin: boolean,
  action: string,
  b: Record<string, any>,
) {
  if (action !== "panel")
    await write(
      "insert into audit(uid,action,at) values(?,?,?)",
      uid,
      action,
      Date.now(),
    );
  if (action === "createEvent") {
    const e = event.parse(b.data);
    check(
      Date.parse(e.end) > Date.parse(e.start) &&
        Date.parse(e.end) > Date.now() &&
        e.capacity >= e.size &&
        new Set(e.missions).size === e.missions.length,
      "Check event dates, capacity and missions.",
    );
    for (const mid of e.missions) {
      const m = JSON.parse(
        (
          await one(
            "select data from missions where id=? and published and not deleted",
            mid,
          )
        )?.data || "null",
      );
      check(
        m &&
          m.difficulty === e.difficulty &&
          (m.clues.length
            ? e.size > 1 && e.mode !== "Solo"
            : e.mode !== "Team"),
        "Match mission difficulty and team format.",
      );
    }
    await write(
      "insert into events(owner,data,code) values(?,?,?)",
      uid,
      JSON.stringify(e),
      code(),
    );
    return;
  }
  if (action === "panel") {
    const entries = await all(
      "select * from events where owner=? or ?",
      uid,
      +admin,
    );
    const participants = await all(
      `select e.eid,p.handle,t.name team,p.id,count(distinct r.mid) done,coalesce(sum(json_extract(d.data,'$.xp')),0) xp,max(d.at) last,
    (select json_group_array(name) from badges where uid=p.id) as badges
    from entrants e join events v on e.eid=v.id join players p on e.uid=p.id left join teams t on e.tid=t.id
    left join roster a on a.uid=e.uid left join runs r on r.id=a.rid and r.eid=e.eid and r.ended>0
    left join decisions d on d.rid=r.id where v.owner=? or ? group by e.eid,p.id`,
      uid,
      +admin,
    );
    const events = entries.map((x) => ({
      ...JSON.parse(x.data),
      code: x.code,
      people: participants
        .filter((p) => p.eid === x.id)
        .map((p) => ({ ...p, badges: JSON.parse(p.badges) })),
    }));
    return {
      events,
      ...(admin
        ? {
            users: await all("select id,handle,role,disabled,xp from players"),
            reports: await all("select * from reports where closed=0"),
            missions: (
              await all("select * from missions where not deleted")
            ).map((x) => ({ ...x, data: JSON.parse(x.data) })),
            qr: await all("select * from qr"),
            drafting: configured(),
            stats: await one(
              "select count(*) runs,count(nullif(ended,0)) finished from runs",
            ),
          }
        : {}),
    };
  }
  check(admin, "Admin access required.");
  switch (action) {
    case "save": {
      const m = mission.parse(b.data);
      if (b.id === 1)
        check(
          !m.requires && !m.clues.length && m.zone === "Campus",
          "The opening quest must stay solo on Campus with no prerequisite.",
        );
      if (b.id)
        check(
          await one(
            "select id from missions where id=? and not deleted",
            id.parse(b.id),
          ),
          "Mission unavailable.",
        );
      const seen = new Set([b.id]);
      let parent = m.requires;
      while (parent) {
        check(!seen.has(parent), "Circular mission prerequisite.");
        seen.add(parent);
        const row = await one(
          "select data from missions where id=? and published and not deleted",
          parent,
        );
        check(row, "Publish the prerequisite first.");
        parent = JSON.parse(row.data).requires;
      }
      check(
        (await one("select 1 from categories where name=?", m.category)) &&
          (!m.requires ||
            (m.requires !== b.id &&
              (await one(
                "select 1 from missions where id=? and not deleted",
                m.requires,
              )))),
        "Check category and prerequisite.",
      );
      if (b.id)
        await write(
          "update missions set data=? where id=? and not deleted",
          JSON.stringify(m),
          id.parse(b.id),
        );
      else
        await write(
          "insert into missions(data,published) values(?,0)",
          JSON.stringify(m),
        );
      break;
    }
    case "delete":
    case "publish":
      const current = await one(
        "select published from missions where id=? and not deleted",
        id.parse(b.id),
      );
      check(current, "Mission unavailable.");
      if (current.published || action === "delete") {
        check(
          !(await one(
            "select 1 from missions where not deleted and json_extract(data,'$.requires')=?",
            b.id,
          )),
          "Remove dependent prerequisites first.",
        );
        check(
          !(await one(
            "select 1 from events e,json_each(e.data,'$.missions') j where j.value=? and julianday(json_extract(e.data,'$.end'))>julianday('now')",
            b.id,
          )),
          "An upcoming or active event uses this mission.",
        );
      }
      check(b.id !== 1, "The opening mission must remain available.");
      await write(
        action === "delete"
          ? "update missions set deleted=1 where id=?"
          : "update missions set published=1-published where id=?",
        id.parse(b.id),
      );
      break;
    case "role":
    case "disable":
      check(b.id !== uid, "You cannot change your own access.");
      if (action === "role")
        await write(
          "update players set role=? where id=?",
          z.enum(roles).parse(b.role),
          id.parse(b.id),
        );
      else
        await write(
          "update players set disabled=1-disabled where id=?",
          id.parse(b.id),
        );
      await write("delete from sessions where uid=?", b.id);
      break;
    case "qr":
      check(
        await one(
          "select id from missions where id=? and not deleted",
          id.parse(b.id),
        ),
      );
      await write("insert into qr values(?,?)", code(), b.id);
      break;
    case "resolve":
      await write("update reports set closed=1 where id=?", id.parse(b.id));
      break;
    case "category":
      await write(
        "insert or ignore into categories values(?)",
        word.parse(b.name),
      );
      break;
    case "removeCategory":
      check(
        !(await one(
          "select 1 from missions where not deleted and json_extract(data,'$.category')=?",
          word.parse(b.name),
        )),
        "Category is in use.",
      );
      await write("delete from categories where name=?", b.name);
      break;
    default:
      check(false);
  }
}
export async function enroll(uid: number, key: string) {
  const row = await one("select * from events where code=?", key);
  check(row, "Check your invitation.");
  const e: EventSpec = JSON.parse(row.data),
    tid = (await team(uid))?.id;
  check(
    Date.parse(e.end) > Date.now() &&
      (await one("select count(*) n from entrants where eid=?", row.id)).n <
        e.capacity,
    "Event full or closed.",
  );
  check(
    e.mode === "Solo" ||
      (tid &&
        (
          await one(
            "select count(*) n from members where tid=? and active",
            tid,
          )
        ).n === e.size),
    "Join a team of " + e.size + " first.",
  );
  await write(
    "insert or ignore into entrants values(?,?,?)",
    row.id,
    uid,
    tid || null,
  );
}
export async function board(uid: number, kind: string, eid: number) {
  if (eid)
    check(await one("select 1 from entrants where uid=? and eid=?", uid, eid));
  const score: Record<string, string> = {
    XP: "xp",
    Missions:
      "(select count(distinct mid) from roster join runs r on r.id=rid where uid=p.id and ended>0)",
    Teamwork: "2",
    "Problem solving": "0",
    Innovation: "4",
    "Truth Hunter":
      "(select count(distinct mid) from roster join runs r on r.id=rid where uid=p.id and ended>0 and json_extract(snapshot,'$.zone')='Digital World')",
  };
  check(Object.hasOwn(score, kind));
  let expr = score[kind];
  if (expr.length === 1)
    expr =
      "(select points from skills where uid=p.id and skill='" +
      skills[Number(expr)] +
      "')";
  if (eid)
    expr =
      "(select sum(best) from (select max(json_extract(data,'$.xp')) best from roster join runs r on r.id=rid join decisions using(rid) where uid=p.id and ended>0 and eid=" +
      eid +
      " group by mid))";
  return await all(
    "select handle,avatar," +
      expr +
      " score from players p where public and not disabled and score>0 order by score desc,handle limit 50",
  );
}
