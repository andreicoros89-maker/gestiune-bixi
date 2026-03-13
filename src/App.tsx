import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  "https://uwznwtcsmqvqdqrwpoth.supabase.co",
  "sb_publishable__nwisYCXveyVzckl5Gyr1w_FQnCxjlP"
);

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [profiles, setProfiles] = useState<any[]>([]);
  const [workplaces, setWorkplaces] = useState<any[]>([]);
  const [userWorkplaces, setUserWorkplaces] = useState<any[]>([]);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedWorkplaceId, setSelectedWorkplaceId] = useState("");

  useEffect(() => {
    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        await loadProfile(currentUser.id);
      } else {
        setProfile(null);
        setProfiles([]);
        setWorkplaces([]);
        setUserWorkplaces([]);
      }

      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (profile?.is_admin) {
      loadAdminData();
    }
  }, [profile]);

  async function init() {
    setLoading(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    const currentUser = session?.user || null;
    setUser(currentUser);

    if (currentUser) {
      await loadProfile(currentUser.id);
    }

    setLoading(false);
  }

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) {
      console.error("Eroare loadProfile:", error);
      setMessage("Nu s-a putut încărca profilul.");
      return;
    }

    setProfile(data);
  }

  async function loadAdminData() {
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
          created_at,
          profile:profiles!user_workplaces_user_id_fkey (
            id,
            email,
            full_name,
            is_admin
          ),
          workplace:workplaces!user_workplaces_workplace_id_fkey (
            id,
            name
          )
        `)
        .order("created_at", { ascending: false }),
    ]);

    if (profilesError) {
      console.error("Eroare profiles:", profilesError);
    }

    if (workplacesError) {
      console.error("Eroare workplaces:", workplacesError);
    }

    if (userWorkplacesError) {
      console.error("Eroare user_workplaces:", userWorkplacesError);
    }

    setProfiles(profilesData || []);
    setWorkplaces(workplacesData || []);
    setUserWorkplaces(userWorkplacesData || []);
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
    setProfiles([]);
    setWorkplaces([]);
    setUserWorkplaces([]);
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
      console.error("Eroare grantAccess:", error);
      setMessage("Nu s-a putut acorda accesul. Poate există deja.");
      return;
    }

    setMessage("Acces acordat.");
    setSelectedUserId("");
    setSelectedWorkplaceId("");
    await loadAdminData();
  }

  async function removeAccess(accessId: string) {
    setMessage("");

    const { error } = await supabase
      .from("user_workplaces")
      .delete()
      .eq("id", accessId);

    if (error) {
      console.error("Eroare removeAccess:", error);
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
      console.error("Eroare toggleAdmin:", error);
      setMessage("Nu s-a putut modifica rolul.");
      return;
    }

    setMessage("Rol actualizat.");
    await loadAdminData();

    if (user?.id === userId) {
      await loadProfile(userId);
    }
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
          <b>Rol:</b> {profile?.is_admin ? "Admin" : "User"}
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

      {profile?.is_admin ? (
        <>
          <h2 style={{ marginTop: 30 }}>Administrare useri</h2>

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
                <p>Nu există useri.</p>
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
                        <b>{uw.profile?.email}</b>
                      </div>
                      <div>{uw.workplace?.name}</div>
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