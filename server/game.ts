import { all, one, write, player, team, notify, check } from "./db.ts";
import {
  skills,
  type Mission,
  type Choice,
  type EventSpec,
} from "../shared.ts";
export const recent = (id: number) =>
  one(
    "select r.*,seat from runs r join roster on r.id=rid where uid=? and dismissed=0 order by r.id desc limit 1",
    id,
  );
const log = (id: number, uid?: number) =>
  all(
    "select d.*,c.earned from decisions d left join credits c on d.rid=c.rid and c.uid=? and d.step=1 where d.rid=? order by d.step",
    uid ?? null,
    id,
  ).map((d) => ({
    ...JSON.parse(d.data),
    at: d.at,
    ...(d.earned == null ? {} : { xp: d.earned }),
  }));
const has = (id: number, name: string) =>
  one("select 1 from badges where uid=? and name=?", id, name);
const completed = (uid: number, mid: number) =>
  one(
    "select 1 from runs join roster on id=rid where uid=? and mid=? and ended>0",
    uid,
    mid,
  );
function unlocked(uid: number, id: number, m: Mission) {
  return (
    !m.requires ||
    !!completed(uid, m.requires) ||
    !!one("select 1 from unlocks where uid=? and mid=?", uid, id)
  );
}
export function start(uid: number, mid: number, eid: number) {
  const row = one(
    "select * from missions where id=? and published and not deleted",
    mid,
  );
  check(row, "Mission unavailable.");
  const m: Mission = JSON.parse(row.data);
  const tid = m.clues.length ? team(uid)?.id : null;
  check(!m.clues.length || tid, "Join a crew first.");
  const ids: number[] = tid
    ? all(
        "select uid from members where tid=? and active order by uid",
        tid,
      ).map((x) => x.uid)
    : [uid];
  check(!tid || ids.length >= 2, "Invite a second player first.");
  if (eid) {
    const event: EventSpec = JSON.parse(
      one("select data from events where id=?", eid)?.data || "null",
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
    const p = player(id);
    check(
      p && (!recent(id) || recent(id).ended),
      "Someone still has an active mission.",
    );
    check(
      eid
        ? one(
            "select 1 from entrants where uid=? and eid=? and (tid=? or ? is null)",
            id,
            eid,
            tid,
            tid,
          )
        : unlocked(id, mid, m),
      "Everyone must unlock this quest or join the event.",
    );
    check(m.zone !== "Startup Lab" || p.startup, "Build your startup first.");
    write("update roster set dismissed=1 where uid=?", id);
  }
  const clock = Math.max(
    1,
    m.hours +
      { School: 2, College: 0, Advanced: -2 }[
        player(uid).mode as "School" | "College" | "Advanced"
      ],
  );
  const rid = write(
    "insert into runs(mid,tid,eid,snapshot,hours) values(?,?,?,?,?)",
    mid,
    tid,
    eid || null,
    row.data,
    clock,
  );
  ids.forEach((id, i) => {
    write("insert into roster(rid,uid,seat) values(?,?,?)", rid, id, i);
    notify(id, "New mission • " + m.title);
  });
}
function options(r: Record<string, any>, uid: number): Choice[] {
  const m: Mission = JSON.parse(r.snapshot);
  if (!r.step) return m.choices;
  const choices = m.responses;
  if (
    !r.tid &&
    [1, 2, 4, 9, 10, 14, 19, 24].includes(r.mid) &&
    (has(uid, "Campus ally") ||
      (m.ally && log(r.id)[0]?.label === m.choices[0].label))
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
export function view(uid: number) {
  const r = recent(uid);
  if (!r) return;
  const m: Mission = JSON.parse(r.snapshot),
    entries = log(r.id, uid);
  const people = all("select * from roster where rid=? order by seat", r.id);
  const votes = all("select * from votes where rid=? and step=?", r.id, r.step);
  const shared = all(
    "select distinct seat from votes join roster using(rid,uid) where rid=? and shared",
    r.id,
  ).map((x) => m.clues[x.seat]);
  const p = player(uid);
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
    options: r.ended ? [] : options(r, uid).map((c) => c.label),
    log: entries,
    evidence: m.evidence,
    team: !!r.tid,
    clue: m.clues[r.seat],
    shared,
    voted: votes.find((x) => x.uid === uid)?.choice ?? null,
    count: votes.filter((x) => x.choice >= 0).length,
    size: people.length,
    reflected: !!one(
      "select 1 from reflections where rid=? and uid=?",
      r.id,
      uid,
    ),
  };
}
function badge(id: number, name: string) {
  if (!has(id, name)) {
    write("insert into badges values(?,?)", id, name);
    notify(id, "Unlocked • " + name);
  }
}
export function decide(uid: number, rid: number, step: number, index: number) {
  const r = recent(uid);
  check(
    r && r.id === rid && r.step === step && !r.ended,
    "This round changed. Refresh to continue.",
  );
  const m: Mission = JSON.parse(r.snapshot);
  const ids = all("select uid from roster where rid=?", rid).map((x) => x.uid);
  const choices = options(r, uid);
  if (r.eid)
    check(
      Date.parse(
        JSON.parse(one("select data from events where id=?", r.eid).data).end,
      ) > Date.now(),
      "Event ended. Leave the mission.",
    );
  if (r.tid) {
    if (index === -1) {
      write(
        "insert into votes values(?,?,?,-1,1) on conflict(rid,uid,step) do update set shared=1",
        rid,
        uid,
        step,
      );
      return;
    }
    check(choices[index]);
    write(
      "insert into votes values(?,?,?,?,0) on conflict(rid,uid,step) do update set choice=excluded.choice",
      rid,
      uid,
      step,
      index,
    );
    const votes = all(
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
  check(
    ids.every((id) => player(id)),
    "A player is unavailable. Close this round and reform the crew.",
  );
  const tired = ids.some((id) => player(id).energy + c.energy < 0);
  const credit = ids.some(
    (id) => player(id).money + c.money < 0 && c.money < 0,
  );
  const hours = r.hours - c.hours - (tired ? 2 : 0) - (credit ? 2 : 0);
  const finish = step === 1;
  const xp = finish ? m.xp + (hours < 0 ? 0 : 20) : 0;
  const result =
    c.result +
    (tired ? " Low energy forced a two-hour rest." : "") +
    (credit ? " Arranging credit cost two hours." : "") +
    (hours < 0 ? " You ran over time and missed the 20 XP bonus." : "");
  write(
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
  write(
    "update runs set step=step+1,hours=?,ended=? where id=?",
    hours,
    finish ? Date.now() : 0,
    rid,
  );
  for (const id of ids) {
    // Store the round score for events, but only award improvements to the profile.
    let earned = 0;
    if (finish) {
      const previous =
        one("select best from rewards where uid=? and mid=?", id, r.mid)
          ?.best ?? 0;
      earned = Math.max(0, xp - previous);
      write(
        "insert into rewards values(?,?,?) on conflict(uid,mid) do update set best=max(best,excluded.best)",
        id,
        r.mid,
        xp,
      );
      write("insert into credits values(?,?,?)", rid, id, earned);
    }
    write(
      "update players set money=money+?, energy=min(100,max(0,energy+?)),reputation=reputation+?,xp=xp+? where id=?",
      c.money,
      c.energy + (tired ? 35 : 0),
      c.rep,
      earned,
      id,
    );
    if (
      !one(
        "select 1 from practiced where uid=? and mid=? and step=? and skill=?",
        id,
        r.mid,
        step,
        c.skill,
      )
    ) {
      write("insert into practiced values(?,?,?,?)", id, r.mid, step, c.skill);
      write(
        "insert into skills values(?,?,1) on conflict(uid,skill) do update set points=points+1",
        id,
        c.skill,
      );
    }
    if (m.ally && !step && !index) badge(id, "Campus ally");
    if (finish) {
      badge(id, "First Mission");
      if (r.tid) badge(id, "Team Player");
      const title: Record<string, string> = {
        "Digital World": "Truth Hunter",
        "Startup Lab": "Builder",
        "Career City": "Negotiator",
        "Future City": "Future Builder",
        "Thinking Lab": "Critical Thinker",
      };
      if (title[m.zone]) badge(id, title[m.zone]);
      if (m.difficulty === "Advanced") badge(id, "Crisis Survivor");
      if (m.category === skills[9]) badge(id, "Ethical Decision Maker");
      if (m.category === skills[4]) badge(id, "Creative Thinker");
      if (
        one(
          "select count(distinct mid) n from roster join runs on rid=id where uid=? and ended>0",
          id,
        ).n >= 10
      )
        badge(id, "Mission Master");
      notify(
        id,
        m.title +
          " complete • +" +
          earned +
          " XP" +
          (r.mid === 1 ? " • World unlocked" : ""),
      );
    }
  }
}
export function state(id: number) {
  const p = id ? player(id) : null;
  const done = new Set(
    all(
      "select distinct mid from roster join runs on rid=id where uid=? and ended>0",
      id,
    ).map((x) => x.mid),
  );
  const unlockedIds = new Set(
    all("select mid from unlocks where uid=?", id).map((x) => x.mid),
  );
  const list = all(
    "select * from missions where published and not deleted",
  ).map((row) => {
    const { choices, responses, twist, clues, ...m } = JSON.parse(row.data);
    return {
      ...m,
      id: row.id,
      team: !!clues.length,
      locked: !!m.requires && !done.has(m.requires) && !unlockedIds.has(row.id),
      done: done.has(row.id),
    };
  });
  const categories = all("select name from categories").map((x) => x.name);
  if (!p) return { p: null, list, categories };
  const t = team(id);
  return {
    list,
    categories,
    p: { ...p, startup: JSON.parse(p.startup) },
    run: view(id),
    messages: all(
      "select msg from inbox where uid=? order by id desc limit 12",
      id,
    ).map((x) => x.msg),
    skills: Object.fromEntries(
      all("select * from skills where uid=?", id).map((x) => [
        x.skill,
        x.points,
      ]),
    ),
    badges: all("select name from badges where uid=?", id).map((x) => x.name),
    teams: all(
      "select name from teams join members on id=tid where uid=?",
      id,
    ).map((x) => x.name),
    team: t && {
      ...t,
      people: all(
        "select handle from players join members on id=uid where tid=? and active",
        t.id,
      ).map((x) => x.handle),
    },
    history: all(
      `select json_extract(r.snapshot,'$.title') title,b.reason,b.note,d.data first,e.data second,
      d.at startTime,e.at endTime,c.earned from runs r join roster a on r.id=a.rid
      join decisions d on d.rid=r.id and d.step=0 join decisions e on e.rid=r.id and e.step=1
      left join reflections b on a.rid=b.rid and a.uid=b.uid
      left join credits c on a.rid=c.rid and a.uid=c.uid
      where a.uid=? and ended>0 order by ended desc limit 50`,
      id,
    ).map((x) => ({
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
    events: all(
      "select * from events join entrants on id=eid where uid=?",
      id,
    ).map((x) => ({ ...JSON.parse(x.data), id: x.id, code: x.code })),
  };
}
