/** The platform's name on a price card. */
const Logo = ({ name }: { name: string }) => (
  <span className="display inline-block bg-(--ink) px-2.5 pb-1.5 pt-1 text-2xl text-(--lemon)" style={{ clipPath: "polygon(0 0, calc(100% - 0.6rem) 0, 100% 0.6rem, 100% 100%, 0 100%)", paddingRight: "0.95rem" }}>
    {name}
  </span>
);

export default Logo;
