import { cn } from "@/lib/utils";
import type { VariantProps } from "class-variance-authority";
import { buttonStyles } from "./buttonStyles";

type Props = React.ComponentProps<"button"> & VariantProps<typeof buttonStyles>;

const Button = ({ look, className, ...props }: Props) => (
  <button className={cn(buttonStyles({ look }), className)} {...props} />
);

export default Button;
