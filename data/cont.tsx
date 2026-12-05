import { FaEnvelope } from "react-icons/fa"
import { CiLocationOn } from "react-icons/ci";
import { MdOutlineMessage, MdOutlinePhone } from "react-icons/md";
import { supportEmail } from "@/data/env";


 
export default {
    title : "contact",
    description : "Visit our Awoyaya pharmacy, call or WhatsApp our team, or email us for friendly, professional pharmacy support.",
    contact : [
        {
            icon: <FaEnvelope/>,
            text: "Email",
            value: supportEmail
        },
        {
            icon : <MdOutlinePhone/>,
            text: "Phone",
            value: "0806 957 6788"
        },
        {
            icon : <MdOutlinePhone/>,
            text: "Phone",
            value: "0912 291 2923"
        },
        {
            icon : <MdOutlineMessage/>,
            text: "WhatsApp",
            value: "0806 957 6788"
        },
        {
            icon : <CiLocationOn/>,
            text: "address",
            value: "122a Hon. Idowu Eletu Street, Awoyaya, Lekki 105101, Lagos"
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



