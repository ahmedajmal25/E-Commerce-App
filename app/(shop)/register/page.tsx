import AccountForm from "@/components/account/AccountForm";
import { safePath } from "@/lib/client";

export const metadata = { title: "Create account" };

const RegisterPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) => <AccountForm mode="register" next={safePath((await searchParams).next)} />;

export default RegisterPage;
