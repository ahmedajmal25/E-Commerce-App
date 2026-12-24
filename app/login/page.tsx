import AccountForm from "@/components/account/AccountForm";
import { safePath } from "@/lib/client";

export const metadata = { title: "Sign in" };

const LoginPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) => <AccountForm mode="login" next={safePath((await searchParams).next)} />;

export default LoginPage;
