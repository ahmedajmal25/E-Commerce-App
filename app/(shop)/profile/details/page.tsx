import DeleteAccount from "@/components/account/DeleteAccount";
import DetailsForm from "@/components/account/DetailsForm";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("details");

const DetailsPage = () => (
  <>
    <DetailsForm />
    <DeleteAccount />
  </>
);

export default DetailsPage;
