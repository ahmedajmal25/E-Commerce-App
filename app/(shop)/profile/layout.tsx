import AccountNav from "@/components/account/AccountNav";
import EmailReminder from "@/components/account/EmailReminder";
import RequireUser from "@/components/account/RequireUser";

const ProfileLayout = ({ children }: { children: React.ReactNode }) => (
  <RequireUser>
    <div className="container-shop pt-8 lg:pt-12">
      <AccountNav />
      <EmailReminder />
      {children}
    </div>
  </RequireUser>
);

export default ProfileLayout;
