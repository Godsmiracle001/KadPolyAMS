import Image from "next/image";

export function BrandLogo() {
  return (
    <span className="brand-icon brand-logo">
      <Image
        src="/assets/kadpoly-logo.jpg"
        width={40}
        height={40}
        alt="Kaduna Polytechnic logo"
        unoptimized
      />
    </span>
  );
}
