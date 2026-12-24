import { Book, Dumbbell, MonitorSmartphone, House, Package, Shirt, Sparkles } from "lucide-react";

const icons = {
  electronics: MonitorSmartphone,
  clothing: Shirt,
  home: House,
  books: Book,
  sports: Dumbbell,
  beauty: Sparkles,
};

const CategoryIcon = ({ icon, className }: { icon: string; className?: string }) => {
  const Icon = icons[icon as keyof typeof icons] ?? Package;
  return <Icon className={className} aria-hidden />;
};

export default CategoryIcon;
