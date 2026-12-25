import ForgotPasswordForm from "@/components/account/ForgotPasswordForm";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("forgotPassword");

const ForgotPasswordPage = () => <ForgotPasswordForm />;

export default ForgotPasswordPage;
