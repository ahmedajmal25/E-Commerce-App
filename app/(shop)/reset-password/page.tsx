import ResetPasswordForm from "@/components/account/ResetPasswordForm";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("newPassword");

const ResetPasswordPage = () => <ResetPasswordForm />;

export default ResetPasswordPage;
