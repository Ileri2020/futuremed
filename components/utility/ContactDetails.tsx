import Image from "next/image";
import {
  pharmacyAddress,
  pharmacyMapUrl,
  pharmacyPhoneNumbers,
  supportEmail,
} from "@/data/env";
import { cn } from "@/lib/utils";

export function ContactDetails({ className }: { className?: string }) {
  const linkClass =
    "inline-flex max-w-full items-center gap-1.5 rounded-md text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm";

  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <a
        href={pharmacyMapUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`View pharmacy address on a map: ${pharmacyAddress}`}
        title={pharmacyAddress}
        className={linkClass}
      >
        <Image src="/contact-icons/address.svg" alt="" width={18} height={20} className="h-5 w-4 shrink-0 object-contain" />
        <span className="break-words">{pharmacyAddress}</span>
      </a>
      {pharmacyPhoneNumbers.map((phone) => (
        <div key={phone.tel} className="inline-flex items-center gap-2">
          <a
            href={`tel:${phone.tel}`}
            aria-label={`Call ${phone.display}`}
            title={`Call ${phone.display}`}
            className={linkClass}
          >
            <Image src="/contact-icons/phone.webp" alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 object-contain" />
            <span>{phone.display}</span>
          </a>
          {phone.whatsapp && (
            <a
              href={`https://wa.me/${phone.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp ${phone.display}`}
              title={`WhatsApp ${phone.display}`}
              className={linkClass}
            >
              <Image src="/contact-icons/whatsapp.webp" alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 object-contain" />
              <span>{phone.display}</span>
            </a>
          )}
        </div>
      ))}
      <a
        href={`mailto:${supportEmail}`}
        aria-label={`Email ${supportEmail}`}
        title={supportEmail}
        className={linkClass}
      >
        <Image src="/contact-icons/gmail.png" alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0 object-contain" />
        <span className="break-all">{supportEmail}</span>
      </a>
    </div>
  );
}
