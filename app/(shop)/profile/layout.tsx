import AccountNav from "@/components/account/AccountNav";
import RequireUser from "@/components/account/RequireUser";

const ProfileLayout = ({ children }: { children: React.ReactNode }) => (
  <RequireUser>
    <div className="container-shop py-10">
      <AccountNav />
      {children}
    </div>
  </RequireUser>
);

export default ProfileLayout;
