"use client"
import { FaLinkedin } from "react-icons/fa"
import { socials } from "@/data/env"
import Image from "next/image"

export const socialIcons = {
  linkedin: <FaLinkedin />,
  facebook: <Image src="/contact-icons/facebook.webp" alt="" width={20} height={20} className="h-5 w-5 rounded-full object-contain" />,
  whatsapp: <Image src="/contact-icons/whatsapp.webp" alt="" width={20} height={20} className="h-5 w-5 rounded-full object-contain" />,
  instagram: <Image src="/contact-icons/instagram.webp" alt="" width={20} height={20} className="h-5 w-5 rounded-full object-contain" />,
  email: <Image src="/contact-icons/gmail.png" alt="" width={20} height={20} className="h-5 w-5 object-contain" />,
}

const Social = ( prop: { containerStyles : string, iconStyles: string} ) => {
  return (
    <div className={prop.containerStyles}>
      {socials.map((item) => {
        return (
            <a key={item.icon} href={item.path} target="_blank" rel="noopener noreferrer" aria-label={`Visit our ${item.icon} page`} className={prop.iconStyles}>
                {socialIcons[item.icon]}
            </a>
        );
      })}
    </div>
  )
}

export default Social




