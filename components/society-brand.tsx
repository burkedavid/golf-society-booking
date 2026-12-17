import Image from 'next/image'

export function SocietyBrand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="society-brand">
      <Image src="/image-640x886.png" width={37} height={51} priority alt="" />
      {compact && <span className="whitespace-nowrap text-[clamp(20px,6.5vw,23px)] tracking-[0.075em] xs:hidden">IGSS</span>}
      <span className={compact ? 'hidden xs:inline' : undefined}>Irish Golf Society <small>Scotland</small></span>
    </span>
  )
}
