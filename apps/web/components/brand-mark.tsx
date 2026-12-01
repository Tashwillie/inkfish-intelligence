import mark from "../../../design/assets/mark-orange.png";
import wordLight from "../../../design/assets/word-light.png";
import wordTeal from "../../../design/assets/word-teal.png";

export function BrandMark({ tone }: { tone: "on-dark" | "on-light" }) {
  const word = tone === "on-dark" ? wordLight : wordTeal;
  const label = tone === "on-dark" ? "text-ink-orange" : "text-ink-orange-text";
  return (
    <span className="flex items-center gap-2.5">
      <img src={mark.src} alt="" height={36} className="h-9 w-auto" />
      <span className="flex flex-col gap-[3px]">
        <img src={word.src} alt="Inkfish" height={18} className="h-[18px] w-auto self-start" />
        <span className={`text-[10px] font-bold tracking-[0.24em] ${label}`}>INTELLIGENCE</span>
      </span>
    </span>
  );
}
