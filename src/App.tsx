import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  "https://uwznwtcsmqvqdqrwpoth.supabase.co",
  "sb_publishable__nwisYCXveyVzckl5Gyr1w_FQnCxjlP"
);

const ADMIN_EMAIL = "andreicoros89@gmail.com";

function getTypeLabel(type: string) {
  if (type === "partner_income") return "Încasări Parteneriate";
  if (type === "direct_income") return "Încasări Directe";
  if (type === "expense") return "Cheltuieli";
  return type;
}

export default function App() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [period, setPeriod] = useState("week");

  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [profiles, setProfiles] = useState<any[]>([]);
  const [workplaces, setWorkplaces] = useState<any[]>([]);
  const [userWorkplaces, setUserWorkplaces] = useState<any[]>([]);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedWorkplaceId, setSelectedWorkplaceId] = useState("");

  const isAdmin =
    (profile?.is_admin === true) ||
    ((user?.email || "").toLowerCase() === ADMIN_EMAIL.toLowerCase());

  useEffect(() => {
    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        await loadProfileSafe(currentUser.id);
        await loadData();
      } else {
        setUser(null);
        setProfile(null);
        setTransactions([]);
        setProfiles([]);
        setWorkplaces([]);
        setUserWorkplaces([]);
      }

      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user && isAdmin) {
      loadAdminData();
    }
  }, [user, isAdmin]);

  async function init() {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    const currentUser = session?.user || null;
    setUser(currentUser);

    if (currentUser) {
      await loadProfileSafe(currentUser.id);
      await loadData();
    }

    setLoading(false);
  }

  async function loadProfileSafe(userId: string) {
    setMessage("");

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("loadProfileSafe error:", error);
      setProfile(null);

      if ((user?.email || "").toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        setMessage("Nu s-a putut încărca profilul.");
      }

      return;
    }

    setProfile(data || null);
  }

  async function loadAdminData() {
    setMessage("");

    const [
      { data: profilesData, error: profilesError },
      { data: workplacesData, error: workplacesError },
      { data: userWorkplacesData, error: userWorkplacesError },
    ] = await Promise.all([
      supabase.from("profiles").select("*").order("email"),
      supabase.from("workplaces").select("*").order("name"),
      supabase
        .from("user_workplaces")
        .select(`
          id,
          user_id,
          workplace_id,
          created_at
        `)
        .order("created_at", { ascending: false }),
    ]);

    if (profilesError) {
      console.error("profilesError:", profilesError);
      setMessage("Nu s-au putut încărca userii.");
    } else {
      setProfiles(profilesData || []);
    }

    if (workplacesError) {
      console.error("workplacesError:", workplacesError);
      setMessage("Nu s-au putut încărca punctele de lucru.");
    } else {
      setWorkplaces(workplacesData || []);
    }

    if (userWorkplacesError) {
      console.error("userWorkplacesError:", userWorkplacesError);
      setMessage("Nu s-au putut încărca accesurile.");
    } else {
      setUserWorkplaces(userWorkplacesData || []);
    }
  }

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
    });
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setTransactions([]);
    setProfiles([]);
    setWorkplaces([]);
    setUserWorkplaces([]);
    setMessage("");
  }

  async function loadData() {
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .order("transaction_date", { ascending: false });

    if (error) {
      console.error("loadData error:", error);
      return;
    }

    setTransactions(data || []);
  }

  async function addTransaction(type: string) {
    if (!amount) return;

    const { error } = await supabase.from("transactions").insert([
      {
        type,
        amount: Number(amount),
        description,
        transaction_date: new Date().toISOString().slice(0, 10),
        workplace_name: "Service GSM",
      },
    ]);

    if (error) {
      console.error("addTransaction error:", error);
      setMessage("Nu s-a putut salva operațiunea.");
      return;
    }

    setAmount("");
    setDescription("");
    await loadData();
  }

  async function grantAccess() {
    setMessage("");

    if (!selectedUserId || !selectedWorkplaceId) {
      setMessage("Selectează userul și punctul de lucru.");
      return;
    }

    const { error } = await supabase.from("user_workplaces").insert([
      {
        user_id: selectedUserId,
        workplace_id: selectedWorkplaceId,
      },
    ]);

    if (error) {
      console.error("grantAccess error:", error);
      setMessage("Nu s-a putut acorda accesul. Poate există deja.");
      return;
    }

    setSelectedUserId("");
    setSelectedWorkplaceId("");
    setMessage("Acces acordat.");
    await loadAdminData();
  }

  async function removeAccess(accessId: string) {
    setMessage("");

    const { error } = await supabase
      .from("user_workplaces")
      .delete()
      .eq("id", accessId);

    if (error) {
      console.error("removeAccess error:", error);
      setMessage("Nu s-a putut șterge accesul.");
      return;
    }

    setMessage("Acces șters.");
    await loadAdminData();
  }

  async function toggleAdmin(userId: string, currentIsAdmin: boolean) {
    setMessage("");

    const { error } = await supabase
      .from("profiles")
      .update({ is_admin: !currentIsAdmin })
      .eq("id", userId);

    if (error) {
      console.error("toggleAdmin error:", error);
      setMessage("Nu s-a putut modifica rolul.");
      return;
    }

    setMessage("Rol actualizat.");
    await loadAdminData();

    if (user?.id === userId) {
      await loadProfileSafe(userId);
    }
  }

  const filteredTransactions = useMemo(() => {
    const now = new Date();

    if (period === "all") return transactions;

    if (period === "month") {
      return transactions.filter((t) => {
        const d = new Date(t.transaction_date);
        return (
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear()
        );
      });
    }

    const day = now.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;

    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() + mondayOffset);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);

    return transactions.filter((t) => {
      const d = new Date(t.transaction_date);
      return d >= startOfWeek && d < endOfWeek;
    });
  }, [transactions, period]);

  const summary = useMemo(() => {
    const partnerTotal = filteredTransactions
      .filter((t) => t.type === "partner_income")
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const directTotal = filteredTransactions
      .filter((t) => t.type === "direct_income")
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const expenseTotal = filteredTransactions
      .filter((t) => t.type === "expense")
      .reduce((sum, t) => sum + Number(t.amount), 0);

    return {
      partnerTotal,
      partner30: partnerTotal * 0.3,
      partner70: partnerTotal * 0.7,
      directTotal,
      expenseTotal,
    };
  }, [filteredTransactions]);

  function getUserLabel(userId: string) {
    const p = profiles.find((x) => x.id === userId);
    if (!p) return userId;
    return p.email || p.full_name || userId;
  }

  function getWorkplaceLabel(workplaceId: string) {
    const w = workplaces.find((x) => x.id === workplaceId);
    if (!w) return workplaceId;
    return w.name;
  }

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center", fontFamily: "Arial" }}>
        Se încarcă...
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ padding: 40, textAlign: "center", fontFamily: "Arial" }}>
        <h1>GestiuneBixi</h1>
        <button
          onClick={signInWithGoogle}
          style={{
            padding: "12px 20px",
            fontSize: 16,
            cursor: "pointer",
          }}
        >
          Login cu Google
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        padding: 40,
        fontFamily: "Arial",
        maxWidth: 1100,
        margin: "0 auto",
      }}
    >
      <h1>GestiuneBixi</h1>

      <div
        style={{
          marginBottom: 16,
          padding: 12,
          background: "#f7f7f7",
          border: "1px solid #ddd",
          borderRadius: 8,
        }}
      >
        <div>
          <b>Logat ca:</b>{" "}
          {user.user_metadata?.full_name || user.email || "Utilizator necunoscut"}
        </div>
        <div>
          <b>Email:</b> {user.email}
        </div>
        <div>
          <b>Rol:</b> {isAdmin ? "Admin" : "User"}
        </div>
      </div>

      <button onClick={signOut}>Logout</button>

      {message && (
        <div
          style={{
            marginTop: 20,
            marginBottom: 20,
            padding: 10,
            background: "#fff3cd",
            border: "1px solid #ffe69c",
            borderRadius: 6,
          }}
        >
          {message}
        </div>
      )}

      {isAdmin ? (
        <>
          <div style={{ marginTop: 30, marginBottom: 20 }}>
            <label>Perioadă: </label>
            <select value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="week">Săptămâna curentă</option>
              <option value="month">Luna curentă</option>
              <option value="all">Tot</option>
            </select>
          </div>

          <h2>Sumar</h2>
          <p>Încasări Parteneriate: {summary.partnerTotal} lei</p>
          <p>30% de predat: {summary.partner30} lei</p>
          <p>70% rămas: {summary.partner70} lei</p>
          <p>Încasări Directe: {summary.directTotal} lei</p>
          <p>Cheltuieli: {summary.expenseTotal} lei</p>

          <h2>Adaugă operațiune</h2>

          <input
            placeholder="Sumă"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            style={{ marginRight: 10 }}
          />

          <input
            placeholder="Descriere"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div style={{ marginTop: 10 }}>
            <button onClick={() => addTransaction("direct_income")}>
              Încasare Directă
            </button>

            <button
              onClick={() => addTransaction("partner_income")}
              style={{ marginLeft: 10 }}
            >
              Încasare Parteneriată
            </button>

            <button
              onClick={() => addTransaction("expense")}
              style={{ marginLeft: 10 }}
            >
              Cheltuială
            </button>
          </div>

          <h2 style={{ marginTop: 30 }}>Ultimele operațiuni</h2>

          {filteredTransactions.map((t) => (
            <div
              key={t.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                borderBottom: "1px solid #eee",
                padding: "8px 0",
              }}
            >
              <div>
                <b>{getTypeLabel(t.type)}</b> {t.description}
              </div>

              <div>
                {t.amount} lei | {t.transaction_date}
              </div>
            </div>
          ))}

          <hr style={{ margin: "30px 0" }} />

          <h2>Administrare useri</h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 30,
              marginTop: 20,
            }}
          >
            <div>
              <h3>Lista useri</h3>

              {profiles.length === 0 ? (
                <p>Nu există useri sau nu s-au încărcat.</p>
              ) : (
                profiles.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderBottom: "1px solid #eee",
                      padding: "10px 0",
                      gap: 12,
                    }}
                  >
                    <div>
                      <div>
                        <b>{p.full_name || "-"}</b>
                      </div>
                      <div>{p.email}</div>
                      <div>{p.is_admin ? "Admin" : "User"}</div>
                    </div>

                    <button onClick={() => toggleAdmin(p.id, p.is_admin)}>
                      {p.is_admin ? "Scoate admin" : "Fă admin"}
                    </button>
                  </div>
                ))
              )}
            </div>

            <div>
              <h3>Acordă acces la punct de lucru</h3>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                >
                  <option value="">Selectează user</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.email}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedWorkplaceId}
                  onChange={(e) => setSelectedWorkplaceId(e.target.value)}
                >
                  <option value="">Selectează punct de lucru</option>
                  {workplaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>

                <button onClick={grantAccess}>Acordă acces</button>
              </div>

              <h3 style={{ marginTop: 30 }}>Accesuri existente</h3>

              {userWorkplaces.length === 0 ? (
                <p>Nu există accesuri configurate.</p>
              ) : (
                userWorkplaces.map((uw) => (
                  <div
                    key={uw.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderBottom: "1px solid #eee",
                      padding: "10px 0",
                      gap: 12,
                    }}
                  >
                    <div>
                      <div>
                        <b>{getUserLabel(uw.user_id)}</b>
                      </div>
                      <div>{getWorkplaceLabel(uw.workplace_id)}</div>
                    </div>

                    <button onClick={() => removeAccess(uw.id)}>Șterge</button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div style={{ marginTop: 40 }}>
            <h3>Puncte de lucru existente</h3>
            {workplaces.map((w) => (
              <div
                key={w.id}
                style={{
                  borderBottom: "1px solid #eee",
                  padding: "8px 0",
                }}
              >
                {w.name}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div style={{ marginTop: 30 }}>
          <h2>Nu ai drepturi de administrare</h2>
          <p>Te-ai autentificat corect, dar acest cont nu este administrator.</p>
        </div>
      )}
    </div>
  );
}