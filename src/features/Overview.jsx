import { useAuth } from "./auth/useAuth";
export function Dashboard() {
  const { user } = useAuth();
  return (
    <>
      <h1>Welcome, {user.firstName}!</h1>
      <p>Farm overview</p>
      <div className="cards">
        {[
          "Total Farms",
          "Active Crops",
          "Total Harvest",
          "Total Revenue",
          "Total Expenses",
        ].map((label) => (
          <article key={label}>
            {label}
            <p>Unavailable</p>
          </article>
        ))}
      </div>
    </>
  );
}
export function Profile() {
  const { user } = useAuth();
  const details = {
    "Full name": user.firstName + " " + user.lastName,
    Email: user.email,
    "Mobile number": user.mobileNumber,
    Roles: user.roles.join(", "),
    "Account status": user.status,
  };
  return (
    <>
      <h1>Profile</h1>
      <dl>
        {Object.entries(details).map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
