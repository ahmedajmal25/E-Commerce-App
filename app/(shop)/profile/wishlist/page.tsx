import Wishlist from "@/components/account/Wishlist";
import { pageTitle } from "@/components/store/pageTitle";

export const generateMetadata = pageTitle("wishlist");

const WishlistPage = () => <Wishlist />;

export default WishlistPage;
