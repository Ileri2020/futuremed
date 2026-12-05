"use client"
import { FaLinkedin, FaFacebook, FaWhatsapp, FaInstagram, FaEnvelope } from "react-icons/fa"
import { socials } from "@/data/env"

export const socialIcons = {
  linkedin: <FaLinkedin />,
  facebook: <FaFacebook />,
  whatsapp: <FaWhatsapp />,
  instagram: <FaInstagram />,
  email: <FaEnvelope />,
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




