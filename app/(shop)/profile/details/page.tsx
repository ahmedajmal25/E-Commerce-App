import DetailsForm from "@/components/account/DetailsForm";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("details");

const DetailsPage = () => <DetailsForm />;

export default DetailsPage;
