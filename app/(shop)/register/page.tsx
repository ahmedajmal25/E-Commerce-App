import AccountForm from "@/components/account/AccountForm";
import { pageTitle } from "@/components/store/pageTitle";
import { safePath } from "@/lib/client";

export const generateMetadata = pageTitle("createAccount");

const RegisterPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) => <AccountForm mode="register" next={safePath((await searchParams).next)} />;

export default RegisterPage;
