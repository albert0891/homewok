import Svg, { Path, Rect } from 'react-native-svg';

/** The jar's drawing, on a 30 by 36 grid. Its contents fill the 21 above its floor at 33. */
const FLOOR = 33;
const DEPTH = 21;
const GLASS = 'M8 8.5c0 3-4 3.4-4 7V29a4 4 0 004 4h14a4 4 0 004-4V15.5c0-3.6-4-4-4-7';

type JarProps = {
  /** How full it is, from 0 to 1. */
  level: number;
  /** The color of the glass and the lid. */
  line: string;
  /** The color of what is in it. */
  contents: string;
};

/** A jar used as a gauge: its level shows what will be left (design/components/ActionTile.md). */
export function Jar({ level, line, contents }: JarProps) {
  const top = FLOOR - DEPTH * level;

  return (
    <Svg width={28} height={33.6} viewBox="0 0 30 36" fill="none">
      {level > 0 && (
        <>
          <Path d={`M4 ${top}H26V29a4 4 0 01-4 4H8a4 4 0 01-4-4Z`} fill={contents} />
          <Path d={`M4 ${top}H26`} stroke={line} strokeWidth={1.5} />
        </>
      )}
      <Path d={GLASS} stroke={line} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={6.5} y={3} width={17} height={5.5} rx={1.8} stroke={line} strokeWidth={2} />
    </Svg>
  );
}
