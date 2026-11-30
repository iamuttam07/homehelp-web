import {
  IconBolt,
  IconHome2,
  IconPaint,
  IconScissors,
  IconSparkles,
  IconTool,
  IconWashMachine,
  type Icon,
} from '@tabler/icons-react'

/** The API sends an icon name per category; these are the matching Tabler icons. */
const ICONS: Record<string, Icon> = {
  sparkles: IconSparkles,
  wrench: IconTool,
  bolt: IconBolt,
  scissors: IconScissors,
  'washing-machine': IconWashMachine,
  'paint-roller': IconPaint,
}

export function CategoryIcon({ name, size = 24 }: { name?: string; size?: number }) {
  const Component = (name && ICONS[name]) || IconHome2
  return <Component size={size} aria-hidden />
}
