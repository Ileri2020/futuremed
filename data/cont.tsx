import { FaEnvelope } from "react-icons/fa"
import { CiLocationOn } from "react-icons/ci";
import { MdOutlineMessage, MdOutlinePhone } from "react-icons/md";
import {
    pharmacyAddress,
    pharmacyPhoneNumbers,
    supportEmail,
} from "@/data/env";


 
export default {
    title : "contact",
    description : "Visit our pharmacy in Ikorodu, call or WhatsApp our team, or email us for friendly, professional pharmacy support.",
    contact : [
        {
            icon: <FaEnvelope/>,
            text: "Email",
            value: supportEmail
        },
        ...pharmacyPhoneNumbers.map((phone) => ({
            icon: <MdOutlinePhone />,
            text: "Phone",
            value: phone.display,
        })),
        {
            icon : <MdOutlineMessage/>,
            text: "WhatsApp",
            value: pharmacyPhoneNumbers[0].display
        },
        {
            icon : <CiLocationOn/>,
            text: "address",
            value: pharmacyAddress
        },
    ],
    team : [
        {
            position : "President",
            name : "Deolu Adediran"
        },
        {
            position : "Director of STEM",
            name : "Joshua Ojerinde"
        },
        {
            position : "Public Relations",
            name : "Olamide Akinola"
        },
        {
            position : "Logistics Team Lead",
            name : "Kemi Falola"
        },
        {
            position : "Health and Safety Consultant",
            name : "Bolaji Ogunbunmi"
        },
        {
            position : "Quality Control",
            name : "Favour Akinsanya"
        },
        {
            position : "Information Technology",
            name : "Tolu Thomas"
        },
    ],
    partners : [
        {
            uri : "../assets/alstein.webp",
            name : "ALSTEIN",
        },
        {
            uri : "../assets/adels.webp",
            name : "Adels",
        },
        {
            uri : "../assets/alstein.webp",
            name : "SageIQ",
        },
        {
            uri : "../assets/adels.webp",
            name : "The Vemoye Foundation",
        },
    ],

}



