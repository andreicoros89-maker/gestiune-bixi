import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  "https://uwznwtcsmqvqdqrwpoth.supabase.co",
  "sb_publishable__nwisYCXveyVzckl5Gyr1w_FQnCxjlP"
);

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

  useEffect(() => {
    checkUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        await loadData();
      } else {
        setTransactions([]);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  async function checkUser() {
    const { data } = await supabase.auth.getSession();
    const currentUser = data.session?.user || null;
    setUser(currentUser);

    if (currentUser) {
      loadData();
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
    setTransactions([]);
  }

  async function loadData() {
    const { data } = await supabase
      .from("transactions")
      .select("*")
      .order("transaction_date", { ascending: false });

    setTransactions(data || []);
  }

  async function addTransaction(type: string) {
    if (!amount) return;

    await supabase.from("transactions").insert([
      {
        type,
        amount: Number(amount),
        description,
        transaction_date: new Date().toISOString().slice(0, 10),
        workplace_name: "Service GSM",
      },
    ]);

    setAmount("");
    setDescription("");
    loadData();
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
        maxWidth: 900,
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
      </div>

      <button onClick={signOut}>Logout</button>

      <div style={{ marginTop: 20, marginBottom: 20 }}>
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
    </div>
  );
}