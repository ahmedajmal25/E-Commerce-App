/** A date in words. Only for data loaded in the browser, which knows the time zone. */
const DateText = ({ date }: { date: string }) => (
  <time dateTime={date}>{new Date(date).toLocaleDateString("en-US", { dateStyle: "long" })}</time>
);

export default DateText;
