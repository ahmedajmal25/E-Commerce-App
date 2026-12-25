import AccountForm from "@/components/account/AccountForm";
import { pageTitle } from "@/components/store/pageTitle";
import { safePath } from "@/lib/client";

export const generateMetadata = pageTitle("signIn");

const LoginPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) => <AccountForm mode="login" next={safePath((await searchParams).next)} />;

export default LoginPage;
