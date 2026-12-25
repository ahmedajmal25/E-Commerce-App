import { useDate } from "./formats";

/** A date in words. Only for data loaded in the browser, which knows the time zone. */
const DateText = ({ date }: { date: string }) => <time dateTime={date}>{useDate()(date)}</time>;

export default DateText;
