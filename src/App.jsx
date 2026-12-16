import React, { useEffect, useState } from "react";
import { db, ready } from "./supabase";
import {
  LayoutDashboard, Users, Trophy, ShieldCheck,
  BookOpen, Settings, LogOut, Plus, RefreshCw,
  ClipboardList, MessageCircle, Activity
} from "lucide-react";

const ROLE = {
  super_admin: "Super Admin",
  organizer_head_judge: "Tashkilotchi / Bosh hakam",
  organizer: "Tashkilotchi",
  judge: "Hakam",
  captain: "Jamoa sardori",
  participant: "Ishtirokchi"
};

const MENU = {
  super_admin: ["home","users","tournaments","teams","judges","logs","settings"],
  organizer_head_judge: ["home","tournaments","teams","judges","judging","logs"],
  organizer: ["home","tournaments","teams"],
  judge: ["home","judging"],
  captain: ["home","questions","chat"],
  participant: ["home","questions","chat"]
};

const LABELS = {
  home: "Bosh sahifa",
  users: "Foydalanuvchilar",
  tournaments: "Turnirlar",
  teams: "Jamoalar",
  judges: "Hakamlar",
  judging: "Hakamlik",
  logs: "Faoliyat jurnali",
  settings: "Platforma sozlamalari",
  questions: "Savollar",
  chat: "Jamoa chati"
};

export default function App() {
  const [session,setSession] = useState(null);
  const [profile,setProfile] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [tab,setTab] = useState("home");
  const [users,setUsers] = useState([]);
  const [teams,setTeams] = useState([]);
  const [tournaments,setTournaments] = useState([]);
  const [questions,setQuestions] = useState([]);
  const [answers,setAnswers] = useState([]);
  const [logs,setLogs] = useState([]);
  const [tournamentId,setTournamentId] = useState("");
  const [newTournament,setNewTournament] = useState("");
  const [newTeam,setNewTeam] = useState("");
  const [newQuestion,setNewQuestion] = useState("");
  const [correctAnswer,setCorrectAnswer] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");

  const [recoveryMode, setRecoveryMode] = useState(false);
const [newPassword, setNewPassword] = useState("");
const [recoveryMessage, setRecoveryMessage] = useState("");
const [recoveryLoading, setRecoveryLoading] = useState(false);

  const role = profile?.role;
  const menu = MENU[role] || [];
  const isOwner = role === "super_admin";
  const isManager = ["super_admin","organizer_head_judge","organizer"].includes(role);
  const isJudge = ["super_admin","organizer_head_judge","judge"].includes(role);

 const [registerMode, setRegisterMode] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [registerLoading, setRegisterLoading] = useState(false);
  useEffect(() => {
    if (!ready) {
      setLoading(false);
      return;
    }

   db.auth.getSession().then(({ data }) => {
  setSession(data.session);
  if (data.session) loadProfile(data.session.user.id);
  else setLoading(false);
});

   const { data: { subscription } } = db.auth.onAuthStateChange(
  (event, current) => {
    setSession(current);

    if (event === "PASSWORD_RECOVERY") {
      setRecoveryMode(true);
      setRecoveryMessage("");
      setLoading(false);
      return;
    }

    if (event === "SIGNED_IN") {
  setRecoveryMode(false);
}
    if (current?.user?.id) {
      loadProfile(current.user.id);
    } else {
      setProfile(null);
      setLoading(false);
    }
  }
);

    return () => subscription.unsubscribe();
  }, []);

  async function saveNewPassword() {
  if (newPassword.length < 8) {
    setRecoveryMessage("Parol kamida 8 ta belgidan iborat bo‘lsin.");
    return;
  }

  setRecoveryLoading(true);
  setRecoveryMessage("");

  const { error } = await db.auth.updateUser({
    password: newPassword,
  });

  setRecoveryLoading(false);

  if (error) {
    setRecoveryMessage(error.message);
    return;
  }

  setRecoveryMode(false);
  setNewPassword("");
  setRecoveryMessage("Parol muvaffaqiyatli yangilandi. Endi tizimga kiring.");
  await db.auth.signOut();
}
  async function register(e) {
  e.preventDefault();
  setError("");

  if (!firstName.trim() || !lastName.trim()) {
    setError("Ism va familiyangizni kiriting.");
    return;
  }

  if (password.length < 8) {
    setError("Parol kamida 8 ta belgidan iborat bo‘lishi kerak.");
    return;
  }

  if (password !== confirmPassword) {
    setError("Parollar mos kelmadi.");
    return;
  }

  setRegisterLoading(true);

  const { error } = await db.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        first_name: firstName.trim(),
        last_name: lastName.trim()
      },
      emailRedirectTo: "https://zakovat-quiz-platform.vercel.app"
    }
  });

  setRegisterLoading(false);

  if (error) {
    setError(error.message);
    return;
  }

  setError("Ro‘yxatdan o‘tish yakunlandi. Emailingizni tasdiqlang.");
  setRegisterMode(false);
}
async function loadProfile(id) {
    const {data,error} = await db
      .from("profiles")
      .select("*")
      .eq("id",id)
      .single();

    if (error) setError("Profil topilmadi: " + error.message);
    else setProfile(data);

    setLoading(false);
  }

  async function startQuestion(questionId) {
  const { data, error } = await db.rpc("open_quiz_question", {
    p_tournament_question_id: questionId
  });

  if (error) {
    setError(error.message);
    return;
  }

  setError("");
  await refresh();
}
  async function refresh() {
   if (recoveryMode) {
    if (!session) return;
   }

    const t = await db.from("tournaments")
      .select("*").order("created_at",{ascending:false});
    if (!t.error) {
      setTournaments(t.data || []);
      if (!tournamentId && t.data?.length) {
        setTournamentId(t.data[0].id);
      }
    }

    const g = await db.from("teams").select("*").order("name");
    if (!g.error) setTeams(g.data || []);

    if (isOwner) {
      const u = await db.from("profiles").select("*");
      if (!u.error) setUsers(u.data || []);

      const l = await db.from("activity_logs")
        .select("*").order("created_at",{ascending:false}).limit(100);
      if (!l.error) setLogs(l.data || []);
    }

    if (isJudge) {
      const a = await db.from("answers")
        .select("*").order("created_at",{ascending:false});
      if (!a.error) setAnswers(a.data || []);
    }
    if (tournamentId) {
 const { data, error } = await db
      .from("tournament_questions")
      .select("id, question_id, question_order, time_limit, status, opened_at, closes_at, rounds!inner(tournament_id), questions(id, question_text, category)")
      .eq("rounds.tournament_id", tournamentId)
      .order("question_order");

    if (error) {
      console.error("Savollar:", error.message);
      setQuestions([]);
    } else {
      setQuestions(data || []);
    }

    if (error) {
      console.error("Savollar:", error.message);
      setQuestions([]);
    } else {
      setQuestions(data || []);
    }
    if (error) {
      console.error("Savollar:", error.message);
      setQuestions([]);
    } else {
      setQuestions(data || []);
    }

  if (error) {
    console.error("Savollar:", error.message);
    setQuestions([]);
  } else {
    setQuestions(data || []);
  }
}
  }

  useEffect(() => {
    refresh();
  }, [session,profile?.role,tournamentId]);

  async function login(e) {
    e.preventDefault();
    setError("");
    setRecoveryMode(false);
setRecoveryMessage("");
    const {error} = await db.auth.signInWithPassword({
      email,
      password
    });
    if (error) setError(error.message);
  }
  async function sendRecoveryEmail(e) {
  e.preventDefault();
  setError("");
  setRecoveryMessage("");

  if (!email.trim()) {
    setError("Email manzilingizni kiriting.");
    return;
  }

  setRecoveryLoading(true);

  const { error } = await db.auth.resetPasswordForEmail(
    email.trim(),
    {
     redirectTo: "https://zakovat-quiz-platform.vercel.app"
    }
  );

  setRecoveryLoading(false);

  if (error) {
    setError(error.message);
  } else {
    setRecoveryMessage(
      "Parolni tiklash havolasi emailingizga yuborildi."
    );
  }
}

async function saveNewPassword(e) {
  e.preventDefault();
  setError("");

  if (newPassword.length < 8) {
    setError("Yangi parol kamida 8 ta belgidan iborat bo‘lsin.");
    return;
  }

  setRecoveryLoading(true);

  const { error } = await db.auth.updateUser({
    password: newPassword
  });

  setRecoveryLoading(false);

  if (error) {
    setError(error.message);
  } else {
    setRecoveryMode(false);
    setNewPassword("");
    setRecoveryMessage("Parol muvaffaqiyatli yangilandi. Endi tizimga kiring.");
    await db.auth.signOut();
  }
}

  async function logout() {
    await db.auth.signOut();
    setSession(null);
    setProfile(null);
  }

  async function createTournament(e) {
    e.preventDefault();
    const {error} = await db.from("tournaments").insert({
     title: newTournament,
      created_by:session.user.id
    });
    if (error) setError(error.message);
    else {
      setNewTournament("");
      refresh();
    }
  }

  async function createTeam(e) {
    e.preventDefault();
    const {error} = await db.from("teams").insert({
      name:newTeam
    });
    if (error) setError(error.message);
    else {
      setNewTeam("");
      refresh();
    }
  }

  async function createQuestion(e) {
  e.preventDefault();
  setError("");

  if (!tournamentId) {
    setError("Avval turnirni tanlang");
    return;
  }

  const { data: round, error: re } = await db
    .from("rounds")
    .select("id")
    .eq("tournament_id", tournamentId)
    .order("round_order")
    .limit(1)
    .single();

  if (re) {
    setError(re.message);
    return;
  }

  const { data: q, error: qe } = await db
    .from("questions")
    .insert({
      question_text: newQuestion.trim(),
      correct_answer: correctAnswer.trim()
    })
    .select("id")
    .single();

  if (qe) {
    setError(qe.message);
    return;
  }

  const { error: linkError } = await db
    .from("tournament_questions")
    .insert({
      round_id: round.id,
      question_id: q.id,
      question_order: 1,
      time_limit: 60,
      status: "pending"
    });

  if (linkError) {
    setError(linkError.message);
    return;
  }

  setNewQuestion("");
  setCorrectAnswer("");
  await refresh();
}

 async function startQuestion(id) {
  setError("");

  const { error } = await db.rpc("start_tournament_question", {
    p_tournament_question_id: id,
  });

  if (error) {
    setError(error.message);
    return;
  }

  setError("Savol boshlandi.");
  await refresh();
}
async function submitAnswer(questionId, answerText) {
  setError("");

  const { data, error } = await db.rpc(
    "submit_tournament_answer",
    {
      p_tournament_question_id: questionId,
      p_answer_text: answerText
    }
  );

  if (error) {
    setError(error.message);
    return;
  }

  setError("Javob muvaffaqiyatli yuborildi!");
  await refresh();
}
async function review(id,correct) {
    const {error} = await db.rpc("judge_team_answer",{
      p_answer_id:id,
      p_is_correct:correct
    });
    if (error) setError(error.message);
    else refresh();
  }

  async function changeRole(userId,newRole) {
    if (!isOwner) return;
    if (userId === session.user.id && newRole !== "super_admin") {
      setError("O‘zingizning Super Admin huquqingizni bu yerdan o‘zgartira olmaysiz.");
      return;
    }

    const {error} = await db.rpc("admin_change_role",{
      p_user_id:userId,
      p_new_role:newRole
    });

    if (error) setError(error.message);
    else refresh();
  }

  if (!ready) return <div className="center">
    Supabase ulanish ma’lumotlarini tekshiring.
  </div>;

  if (loading) return <div className="center">Yuklanmoqda...</div>;

   if (!session) {
  return (
    <div className="center">
      <div className="login">
        <h1>ZAKOVAT <i>QUIZ</i></h1>
        <p>Intellektual turnir platformasi</p>

        {recoveryMode ? (
          <form onSubmit={saveNewPassword}>
            <h2>Yangi parol o‘rnatish</h2>

            <input
              type="password"
              placeholder="Yangi parol"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />

            <button type="submit" disabled={recoveryLoading}>
              {recoveryLoading ? "Saqlanmoqda..." : "Yangi parolni saqlash"}
            </button>

            <button
              type="button"
              onClick={() => {
                setRecoveryMode(false);
                setNewPassword("");
                setError("");
              }}
            >
              Orqaga
            </button>
          </form>
        ) : registerMode ? (
          <form onSubmit={register}>
  <h2>Ro‘yxatdan o‘tish</h2>

  <input
    type="text"
    placeholder="Ismingiz"
    value={firstName}
    onChange={(e) => setFirstName(e.target.value)}
    required
  />

  <input
    type="text"
    placeholder="Familiyangiz"
    value={lastName}
    onChange={(e) => setLastName(e.target.value)}
    required
  />

  <input
    type="email"
    placeholder="Email manzil"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    required
  />

  <input
    type="password"
    placeholder="Parol (kamida 8 belgi)"
    value={password}
    onChange={(e) => setPassword(e.target.value)}
    minLength={8}
    required
  />

  <input
    type="password"
    placeholder="Parolni tasdiqlang"
    value={confirmPassword}
    onChange={(e) => setConfirmPassword(e.target.value)}
    required
  />

  <button type="submit" disabled={registerLoading}>
    {registerLoading ? "Kutilmoqda..." : "Ro‘yxatdan o‘tish"}
  </button>

  <button type="button" onClick={() => setRegisterMode(false)}>
    Kirish oynasiga qaytish
  </button>
</form>
) : (
          <form onSubmit={login}>
            <h2>Platformaga kirish</h2>

            <input
              type="email"
              placeholder="Email manzil"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Parol"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button type="submit">KIRISH</button>

            <button
              type="button"
              onClick={sendRecoveryEmail}
              disabled={recoveryLoading}
            >
              {recoveryLoading
                ? "Yuborilmoqda..."
                : "Parolni unutdingizmi?"}
            </button>
         <button
  type="button"
  onClick={() => setRegisterMode(true)}
>
  Ro‘yxatdan o‘tish
</button>
          </form>
        )}

        {error && <p className="error">{error}</p>}
        {recoveryMessage && <p>{recoveryMessage}</p>}
      </div>
    </div>
  );
}

  
  return (
    <div className="center">
      <h2>Yangi parol o‘rnatish</h2>
      <form onSubmit={saveNewPassword}>
        <input
          type="password"
          placeholder="Yangi parol"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
        <button type="submit">Parolni yangilash</button>
      </form>
      {error && <p className="error">{error}</p>}
      {recoveryMessage && <p>{recoveryMessage}</p>}
    </div>
  );

  if (!profile) return <div className="center">
    <h2>Profil aniqlanmadi</h2>
    <p>{error}</p>
    <button onClick={logout}>Chiqish</button>
  </div>;

  return <div className="layout">
    <aside>
      <div className="brand">ZAKOVAT <i>QUIZ</i></div>
      <div className="profile">
        <div className="avatar">{profile.full_name?.[0] || "Z"}</div>
        <div>
          <b>{profile.full_name}</b>
          <small>{ROLE[role]}</small>
        </div>
      </div>

      <nav>
        {menu.map(item => (
          <button key={item}
            className={tab===item?"nav active":"nav"}
            onClick={()=>setTab(item)}>
            {item==="home" && <LayoutDashboard/>}
            {item==="users" && <Users/>}
            {item==="tournaments" && <Trophy/>}
            {item==="teams" && <Users/>}
            {item==="judges" && <ShieldCheck/>}
            {item==="judging" && <ClipboardList/>}
            {item==="logs" && <Activity/>}
            {item==="settings" && <Settings/>}
            {item==="questions" && <BookOpen/>}
            {item==="chat" && <MessageCircle/>}
            {LABELS[item]}
          </button>
        ))}
      </nav>

      <button className="logout" onClick={logout}>
        <LogOut/> Chiqish
      </button>
    </aside>

    <main>
      <header>
        <div>
          <p className="eyebrow">ZAKOVAT QUIZ / BOSHQARUV TIZIMI</p>
          <h1>{LABELS[tab]}</h1>
        </div>
        <button className="refresh" onClick={refresh}>
          <RefreshCw size={17}/> Yangilash
        </button>
      </header>

      {error && <div className="error">
        {error}
        <button onClick={()=>setError("")}>Yopish</button>
      </div>}

      {tab==="home" && <>
        <section className="stats">
          <div className="card"><small>Turnirlar</small><h2>{tournaments.length}</h2></div>
          <div className="card"><small>Jamoalar</small><h2>{teams.length}</h2></div>
          <div className="card"><small>Savollar</small><h2>{questions.length}</h2></div>
        </section>

        <section className="card">
          <h2>Reyting jadvali</h2>
          {[...teams].sort((a,b)=>(b.score0)-(a.score0))
            .map((team,index,list)=>{
              const prev=list[index-1];
              const rank=prev && prev.score===team.score ? prev.rank : index+1;
              team.rank=rank;
              return <div className="team-row" key={team.id}>
                <b>{rank}. {team.name}</b>
                <strong>{team.score||0} ball</strong>
              </div>;
            })}
        </section>
      </>}

      {tab==="users" && isOwner && <section className="card">
        <h2>Barcha foydalanuvchilar</h2>
        {users.map(user=><div className="user-row" key={user.id}>
          <div><b>{user.full_name || user.first_name}</b>
            <small>{user.id}</small></div>
          <select value={user.role}
            disabled={user.id===session.user.id}
            onChange={e=>changeRole(user.id,e.target.value)}>
            {Object.entries(ROLE).map(([key,label])=>
              <option key={key} value={key}>{label}</option>)}
          </select>
        </div>)}
        <p className="muted">Rol o‘zgartirish uchun serverdagi admin_change_role funksiyasi talab qilinadi.</p>
      </section>}

      {tab==="tournaments" && <>
        <section className="card">
          <h2>Turnirlar</h2>
          <select value={tournamentId}
            onChange={e=>setTournamentId(e.target.value)}>
            <option value="">Turnirni tanlang</option>
            {tournaments.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {isManager && <form onSubmit={createTournament}>
            <input placeholder="Yangi turnir nomi"
              value={newTournament}
              onChange={e=>setNewTournament(e.target.value)} required/>
            <button><Plus size={16}/> Turnir yaratish</button>
          </form>}
        </section>

        {isManager && <section className="card">
          <h2>Savol qo‘shish</h2>
          <form onSubmit={createQuestion}>
            <textarea placeholder="Savol matni"
              value={newQuestion}
              onChange={e=>setNewQuestion(e.target.value)} required/>
            <input placeholder="To‘g‘ri javob"
              value={correctAnswer}
              onChange={e=>setCorrectAnswer(e.target.value)} required/>
            <button>Savolni saqlash</button>
          </form>
        </section>}

       <section className="card">
  <h2>Savollar</h2>

  {questions.map((q, i) => (
    <div className="team-row" key={q.id}>
      <span>
       {i + 1}. {q.question_text ||  q.text} ({q.points || 1} ball)
      </span>

      {profile?.role === "captain" && (
        <form onSubmit={(e) => {
          e.preventDefault();
          submitAnswer(q.id, e.currentTarget.elements.answer.value);
          e.currentTarget.reset();
        }}>
          <input
            name="answer"
            placeholder="Javobingizni kiriting"
            required
          />
          <button type="submit">JAVOBNI YUBORISH</button>
        </form>
      )}

      {isManager && (
        <button onClick={() => startQuestion(q.id)}>
          SAVOLNI BOSHLASH
        </button>
      )}
    </div>
  ))}
</section>
      </>}
      {tab==="teams" && <section className="card">
        <h2>Jamoalar</h2>
        {isManager && <form onSubmit={createTeam}>
          <input placeholder="Jamoa nomi" value={newTeam}
            onChange={e=>setNewTeam(e.target.value)} required/>
          <button><Plus size={16}/> Jamoa qo‘shish</button>
        </form>}
        {teams.map(team=><div className="team-row" key={team.id}>
          <b>{team.name}</b><strong>{team.score||0} ball</strong>
        </div>)}
      </section>}

      {tab==="judges" && <section className="card">
        <h2>Hakamlar ro‘yxati</h2>
        {users.filter(u=>u.role==="judge" || u.role==="organizer_head_judge")
          .map(u=><p key={u.id}>{u.full_name} — {ROLE[u.role]}</p>)}
        {!isOwner && <p>Hakamlar ro‘yxati administrator tomonidan boshqariladi.</p>}
      </section>}

      {tab==="judging" && isJudge && <section className="card">
        <h2>Tekshirilmagan javoblar</h2>
        {answers.filter(a=>a.status==="pending").map(a=>
          <div className="answer-row" key={a.id}>
            <b>{a.answer_text}</b>
            <div>
              <button onClick={()=>review(a.id,true)}>To‘g‘ri</button>
              <button className="reject" onClick={()=>review(a.id,false)}>Noto‘g‘ri</button>
            </div>
          </div>
        )}
      </section>}

      {tab==="logs" && isOwner && <section className="card">
        <h2>Faoliyat jurnali</h2>
        {logs.map(log=><div className="team-row" key={log.id}>
          <span>{log.event_type}</span>
          <small>{new Date(log.created_at).toLocaleString("uz-UZ")}</small>
        </div>)}
      </section>}

      {tab==="settings" && isOwner && <section className="card">
        <h2>Platforma sozlamalari</h2>
        <p>Platforma nomi: ZAKOVAT QUIZ</p>
        <p>Platforma egasi: {profile.full_name}</p>
        <p>Hisob roli: {ROLE[role]}</p>
        <p>Super Admin vakolati faqat platforma egasiga tegishli.</p>
      </section>}

      {tab==="questions" && <section className="card">
        {questions.map((q, i) => (
  <div className="team-row" key={q.id}>
    <span>
      {i + 1}. {q.questions?.question_text || "Savol"}
    </span>

    {isManager && (
      <button
        onClick={() => startQuestion(q.id)}
        disabled={q.status === "active"}
      >
        {q.status === "active" ? "SAVOL FAOL" : "SAVOLNI BOSHLASH"}
      </button>
    )}

    {q.status === "active" && (
      <strong>Faol</strong>
    )}
  </div>
))}
      </section>}

      {tab==="chat" && <section className="card">
        <h2>Jamoa muhokamasi</h2>
        <p>Chat oynasi mavjud. Xabar yuborish funksiyasi keyingi ulanish bosqichida yakunlanadi.</p>
      </section>}
    </main>
  </div>;
}