import type { InStatement, InValue } from "@libsql/client";
import {
  readBatch,
  writeBatch,
  all,
  one,
  write,
  player,
  team,
  notify,
  check,
} from "./db.ts";
import {
  skills,
  type Mission,
  type Choice,
  type EventSpec,
} from "../shared.ts";
export const recent = async (id: number) =>
  await one(
    "select r.*,seat from runs r join roster on r.id=rid where uid=? and dismissed=0 order by r.id desc limit 1",
    id,
  );
const log = async (id: number, uid?: number) =>
  (
    await all(
      "select d.*,c.earned from decisions d left join credits c on d.rid=c.rid and c.uid=? and d.step=1 where d.rid=? order by d.step",
      uid ?? null,
      id,
    )
  ).map((d) => ({
    ...JSON.parse(d.data),
    at: d.at,
    ...(d.earned == null ? {} : { xp: d.earned }),
  }));
const has = async (id: number, name: string) =>
  await one("select 1 from badges where uid=? and name=?", id, name);
const completed = async (uid: number, mid: number) =>
  await one(
    "select 1 from runs join roster on id=rid where uid=? and mid=? and ended>0",
    uid,
    mid,
  );
async function unlocked(uid: number, id: number, m: Mission) {
  return (
    !m.requires ||
    !!(await completed(uid, m.requires)) ||
    !!(await one("select 1 from unlocks where uid=? and mid=?", uid, id))
  );
}
export async function start(uid: number, mid: number, eid: number) {
  const row = await one(
    "select * from missions where id=? and published and not deleted",
    mid,
  );
  check(row, "Mission unavailable.");
  const m: Mission = JSON.parse(row.data);
  const tid = m.clues.length ? (await team(uid))?.id : null;
  check(!m.clues.length || tid, "Join a crew first.");
  const ids: number[] = tid
    ? (
        await all(
          "select uid from members where tid=? and active order by uid",
          tid,
        )
      ).map((x) => x.uid)
    : [uid];
  check(!tid || ids.length >= 2, "Invite a second player first.");
  if (eid) {
    const event: EventSpec = JSON.parse(
      (await one("select data from events where id=?", eid))?.data || "null",
    );
    check(
      event &&
        event.missions.includes(mid) &&
        Date.parse(event.start) <= Date.now() &&
        Date.parse(event.end) > Date.now(),
      "Outside event window.",
    );
    check(!tid || ids.length === event.size, "Match the event team size.");
  }
  for (const id of ids) {
    const p = await player(id);
    const active = await recent(id);
    check(
      p && (!active || active.ended),
      "Someone still has an active mission.",
    );
    check(
      eid
        ? await one(
            "select 1 from entrants where uid=? and eid=? and (tid=? or ? is null)",
            id,
            eid,
            tid,
            tid,
          )
        : await unlocked(id, mid, m),
      "Everyone must unlock this quest or join the event.",
    );
    check(m.zone !== "Startup Lab" || p.startup, "Build your startup first.");
    await write("update roster set dismissed=1 where uid=?", id);
  }
  const clock = Math.max(
    1,
    m.hours +
      { School: 2, College: 0, Advanced: -2 }[
        (await player(uid)).mode as "School" | "College" | "Advanced"
      ],
  );
  const rid = await write(
    "insert into runs(mid,tid,eid,snapshot,hours) values(?,?,?,?,?)",
    mid,
    tid,
    eid || null,
    row.data,
    clock,
  );
  for (const [i, id] of ids.entries()) {
    await write("insert into roster(rid,uid,seat) values(?,?,?)", rid, id, i);
    await notify(id, "New mission • " + m.title);
  }
}
async function options(r: Record<string, any>, uid: number): Promise<Choice[]> {
  const m: Mission = JSON.parse(r.snapshot);
  if (!r.step) return m.choices;
  const choices = m.responses;
  if (
    !r.tid &&
    [1, 2, 4, 9, 10, 14, 19, 24].includes(r.mid) &&
    ((await has(uid, "Campus ally")) ||
      (m.ally && (await log(r.id))[0]?.label === m.choices[0].label))
  )
    choices.push({
      label: "Call in the robotics crew’s favor",
      result:
        "The crew handles logistics while you focus on the work. You owe them a shift next week.",
      money: 0,
      energy: -6,
      rep: 4,
      hours: 1,
      skill: skills[2],
    });
  return choices;
}
export async function view(uid: number) {
  const r = await recent(uid);
  if (!r) return;
  const m: Mission = JSON.parse(r.snapshot),
    entries = await log(r.id, uid);
  const people = await all(
    "select * from roster where rid=? order by seat",
    r.id,
  );
  const votes = await all(
    "select * from votes where rid=? and step=?",
    r.id,
    r.step,
  );
  const shared = (
    await all(
      "select distinct seat from votes join roster using(rid,uid) where rid=? and shared",
      r.id,
    )
  ).map((x) => m.clues[x.seat]);
  const p = await player(uid);
  const intro =
    m.zone === "Career City"
      ? "Your role • " + p.career + ". "
      : m.zone === "Startup Lab"
        ? JSON.parse(p.startup)[0] +
          " • " +
          JSON.parse(p.startup)[2] +
          " • ₹" +
          JSON.parse(p.startup)[5] +
          ". "
        : "";
  return {
    id: r.id,
    mid: r.mid,
    title: m.title,
    hours: r.hours,
    step: r.step,
    ended: r.ended,
    scene: intro + (r.step ? m.twist : m.story),
    options: r.ended ? [] : (await options(r, uid)).map((c) => c.label),
    log: entries,
    evidence: m.evidence,
    team: !!r.tid,
    clue: m.clues[r.seat],
    shared,
    voted: votes.find((x) => x.uid === uid)?.choice ?? null,
    count: votes.filter((x) => x.choice >= 0).length,
    size: people.length,
    reflected: !!(await one(
      "select 1 from reflections where rid=? and uid=?",
      r.id,
      uid,
    )),
  };
}
export async function decide(
  uid: number,
  rid: number,
  step: number,
  index: number,
) {
  const r = await recent(uid);
  check(
    r && r.id === rid && r.step === step && !r.ended,
    "This round changed. Refresh to continue.",
  );
  const m: Mission = JSON.parse(r.snapshot);
  const ids = (await all("select uid from roster where rid=?", rid)).map(
    (x) => x.uid,
  );
  const choices = await options(r, uid);
  if (r.eid)
    check(
      Date.parse(
        JSON.parse(
          (await one("select data from events where id=?", r.eid)).data,
        ).end,
      ) > Date.now(),
      "Event ended. Leave the mission.",
    );
  if (r.tid) {
    if (index === -1) {
      await write(
        "insert into votes values(?,?,?,-1,1) on conflict(rid,uid,step) do update set shared=1",
        rid,
        uid,
        step,
      );
      return;
    }
    check(choices[index]);
    await write(
      "insert into votes values(?,?,?,?,0) on conflict(rid,uid,step) do update set choice=excluded.choice",
      rid,
      uid,
      step,
      index,
    );
    const votes = await all(
      "select choice,count(*) n from votes where rid=? and step=? and choice>=0 group by choice order by n desc",
      rid,
      step,
    );
    if (
      votes.reduce((a, v) => a + v.n, 0) < ids.length ||
      votes[0].n === votes[1]?.n
    )
      return;
    index = votes[0].choice;
  }
  const c = choices[index];
  check(c);
  const balances = await all(
    `select p.id,p.money,p.energy,p.alerts,coalesce(w.best,0) best,
     (select count(distinct x.mid) from roster z join runs x on z.rid=x.id where z.uid=p.id and (x.ended>0 or x.id=?)) cleared,
     (select json_group_array(name) from badges where uid=p.id) badges
     from roster a join players p on a.uid=p.id left join rewards w on w.uid=p.id and w.mid=?
     where a.rid=? and not p.disabled`,
    rid,
    r.mid,
    rid,
  );
  check(
    balances.length === ids.length,
    "A player is unavailable. Close this round and reform the crew.",
  );
  const tired = balances.some((p) => p.energy + c.energy < 0);
  const credit = balances.some((p) => p.money + c.money < 0 && c.money < 0);
  const hours = r.hours - c.hours - (tired ? 2 : 0) - (credit ? 2 : 0);
  const finish = step === 1;
  const xp = finish ? m.xp + (hours < 0 ? 0 : 20) : 0;
  const result =
    c.result +
    (tired ? " Low energy forced a two-hour rest." : "") +
    (credit ? " Arranging credit cost two hours." : "") +
    (hours < 0 ? " You ran over time and missed the 20 XP bonus." : "");
  const statements: InStatement[] = [];
  function queue(sql: string, ...args: InValue[]) {
    statements.push({ sql, args });
  }
  queue(
    "insert into decisions values(?,?,?,?)",
    rid,
    step,
    JSON.stringify({
      ...c,
      hours: r.hours - hours,
      energy: c.energy + (tired ? 35 : 0),
      result,
      xp,
    }),
    Date.now(),
  );
  queue(
    "update runs set step=step+1,hours=?,ended=? where id=?",
    hours,
    finish ? Date.now() : 0,
    rid,
  );
  for (const row of balances) {
    const id = row.id;
    const badges = new Set<string>(JSON.parse(row.badges));
    function notice(message: string) {
      if (row.alerts)
        queue("insert into inbox(uid,msg) values(?,?)", id, message);
    }
    function badge(name: string) {
      if (badges.has(name)) return;
      badges.add(name);
      queue("insert into badges values(?,?)", id, name);
      notice("Unlocked • " + name);
    }
    // Store the round score for events, but only award improvements to the profile.
    let earned = 0;
    if (finish) {
      earned = Math.max(0, xp - row.best);
      queue(
        "insert into rewards values(?,?,?) on conflict(uid,mid) do update set best=max(best,excluded.best)",
        id,
        r.mid,
        xp,
      );
      queue("insert into credits values(?,?,?)", rid, id, earned);
    }
    queue(
      "update players set money=money+?, energy=min(100,max(0,energy+?)),reputation=reputation+?,xp=xp+? where id=?",
      c.money,
      c.energy + (tired ? 35 : 0),
      c.rep,
      earned,
      id,
    );
    queue(
      "insert or ignore into practiced values(?,?,?,?)",
      id,
      r.mid,
      step,
      c.skill,
    );
    queue(
      "insert into skills(uid,skill,points) select ?,?,1 where changes()=1 on conflict(uid,skill) do update set points=points+1",
      id,
      c.skill,
    );
    if (m.ally && !step && !index) badge("Campus ally");
    if (finish) {
      badge("First Mission");
      if (r.tid) badge("Team Player");
      const title: Record<string, string> = {
        "Digital World": "Truth Hunter",
        "Startup Lab": "Builder",
        "Career City": "Negotiator",
        "Future City": "Future Builder",
        "Thinking Lab": "Critical Thinker",
      };
      if (title[m.zone]) badge(title[m.zone]);
      if (m.difficulty === "Advanced") badge("Crisis Survivor");
      if (m.category === skills[9]) badge("Ethical Decision Maker");
      if (m.category === skills[4]) badge("Creative Thinker");
      if (row.cleared >= 10) badge("Mission Master");
      notice(
        m.title +
          " complete • +" +
          earned +
          " XP" +
          (r.mid === 1 ? " • World unlocked" : ""),
      );
    }
  }
  await writeBatch(statements);
}
export async function state(id: number) {
  const p = id ? await player(id) : null;
  const [
    missions,
    groups,
    cleared,
    access,
    inbox,
    points,
    awards,
    teams,
    people,
    timeline,
    events,
  ] = await readBatch([
    "select * from missions where published and not deleted",
    "select name from categories",
    ...(p
      ? [
          "select distinct mid from roster join runs on rid=id where uid=? and ended>0",
          "select mid from unlocks where uid=?",
          "select msg from inbox where uid=? order by id desc limit 12",
          "select * from skills where uid=?",
          "select name from badges where uid=?",
          "select name from teams join members on id=tid where uid=?",
          "select handle from players join members on id=uid where tid=(select tid from members where uid=? and active) and active",
          `select json_extract(r.snapshot,'$.title') title,b.reason,b.note,d.data first,e.data second,
      d.at startTime,e.at endTime,c.earned from runs r join roster a on r.id=a.rid
      join decisions d on d.rid=r.id and d.step=0 join decisions e on e.rid=r.id and e.step=1
      left join reflections b on a.rid=b.rid and a.uid=b.uid
      left join credits c on a.rid=c.rid and a.uid=c.uid
      where a.uid=? and ended>0 order by ended desc limit 50`,
          "select * from events join entrants on id=eid where uid=?",
        ].map((sql) => ({ sql, args: [id] }))
      : []),
  ]);
  const done = new Set(cleared?.map((x) => x.mid));
  const unlockedIds = new Set(access?.map((x) => x.mid));
  const list = missions.map((row) => {
    const { choices, responses, twist, clues, ...m } = JSON.parse(row.data);
    return {
      ...m,
      id: row.id,
      team: !!clues.length,
      locked: !!m.requires && !done.has(m.requires) && !unlockedIds.has(row.id),
      done: done.has(row.id),
    };
  });
  const categories = groups.map((x) => x.name);
  if (!p) return { p: null, list, categories };
  const [t, run] = await Promise.all([team(id), view(id)]);
  return {
    list,
    categories,
    p: { ...p, startup: JSON.parse(p.startup) },
    run,
    messages: inbox.map((x) => x.msg),
    skills: Object.fromEntries(points.map((x) => [x.skill, x.points])),
    badges: awards.map((x) => x.name),
    teams: teams.map((x) => x.name),
    team: t && { ...t, people: people.map((x) => x.handle) },
    history: timeline.map((x) => ({
      title: x.title,
      reason: x.reason,
      note: x.note,
      log: [
        { ...JSON.parse(x.first), at: x.startTime },
        {
          ...JSON.parse(x.second),
          at: x.endTime,
          ...(x.earned == null ? {} : { xp: x.earned }),
        },
      ],
    })),
    events: events.map((x) => ({
      ...JSON.parse(x.data),
      id: x.id,
      code: x.code,
    })),
  };
}
