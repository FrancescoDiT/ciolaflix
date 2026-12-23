import { cn } from "cn";

type SliderProps = {
  label: string;
  /** The value in words, for screen readers. */
  valueText?: string;
  value: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** The bar only shows the value. */
  isDisabled?: boolean;
  title?: string;
  /** Colour of the part already covered. */
  fill: string;
  className?: string;
};

/** A native range input over a flat bar, because browsers draw its track in different ways. */
export function Slider({ label, valueText, value, max, step, onChange, isDisabled, title, fill, className }: SliderProps) {
  return (
    <div className={cn("relative flex h-11 items-center", className)}>
      <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-[4px] bg-border">
        <div className={cn("h-full", fill)} style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }} />
      </div>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        disabled={isDisabled}
        title={title}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
        aria-valuetext={valueText}
        className="absolute inset-0 size-full cursor-pointer appearance-none rounded-sm bg-transparent -outline-offset-2 [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-[6px] [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-paper [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-[6px] [&::-webkit-slider-thumb]:bg-paper disabled:cursor-default disabled:[&::-moz-range-thumb]:invisible disabled:[&::-webkit-slider-thumb]:invisible"
      />
    </div>
  );
}
