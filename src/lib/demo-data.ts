import { identity } from "@/lib/identity";
import { sendDonationSms } from "@/lib/sms";
import type { WorkspaceData, Profile, Role, DuesRecord, UnitEvent, Procurement, Donation, Circular, Activity, ClaimCode, MembershipApplication } from "@/lib/types";
import { generateClaimCode, hashClaimCode, normalizeCode, checkClaimRateLimit, resetClaimRateLimit, demoClaimCodesStore } from "@/lib/claim-codes";
import {
  KARALA_RIVER_MILESTONES,
  KARALA_RIVER_CAMPAIGN_DATA,
  PRAFULLA_RAY_MILESTONES,
  PRAFULLA_RAY_CAMPAIGN_DATA,
} from "@/lib/campaign-data";

export const DEMO_ADMIN_ID = "10000000-0000-4000-8000-000000000001";
export const DEMO_OPENING_BALANCE = 24800;

const uid = (group: number, n: number) => `${group}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const sampleVenues = [
  { location: `Community outreach venue, ${identity.city}` },
  { location: `${identity.name} meeting venue, ${identity.city}` },
  { location: `Community meeting point, ${identity.city}` },
  { location: `Workshop venue, ${identity.city}` },
];

const unitCircularTitle = `Science for every ${identity.city} neighbourhood`;
const unitCircularContent = `Our ${identity.name}’s ${identity.city} outreach is coming up. We invite every member to help make science accessible, joyful, and rooted in evidence.\n\nPlease reach the venue one hour before the programme. Demonstration volunteers should review the safety checklist and bring their assigned materials.\n\nTogether, we can build a culture that welcomes questions. Contact unit executive Arunabha Ghosh or the organizing committee if you would like to join the outreach team.`;

export interface RealMemberSpec {
  id: string;
  fullName: string;
  phone: string | null;
  role: "admin" | "organizer" | "volunteer" | "member";
  monthlyPledge: number;
  avatarColor: "peach" | "sage" | "blue" | "lavender" | "sand";
  paid: boolean;
}

export const REAL_MEMBERS: RealMemberSpec[] = [
  { id: DEMO_ADMIN_ID, fullName: "Arunabha Ghosh", phone: "9832012345", role: "admin", monthlyPledge: 100, avatarColor: "peach", paid: true },
  { id: uid(1, 2), fullName: "Utsav Sen", phone: null, role: "volunteer", monthlyPledge: 50, avatarColor: "sage", paid: true },
  { id: uid(1, 3), fullName: "Pritam Sarkar", phone: null, role: "admin", monthlyPledge: 50, avatarColor: "blue", paid: true },
  { id: uid(1, 4), fullName: "Hari Roy", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "sand", paid: true },
  { id: uid(1, 5), fullName: "Soham Das", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "lavender", paid: true },
  { id: uid(1, 6), fullName: "Samarpan Chakraborty", phone: null, role: "organizer", monthlyPledge: 50, avatarColor: "peach", paid: true },
  { id: uid(1, 7), fullName: "Kunal Roy", phone: null, role: "admin", monthlyPledge: 100, avatarColor: "sage", paid: true },
  { id: uid(1, 8), fullName: "Kaushiki Ray", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "blue", paid: true },
  { id: uid(1, 9), fullName: "Udita Roy Basunia", phone: null, role: "organizer", monthlyPledge: 50, avatarColor: "sand", paid: true },
  { id: uid(1, 10), fullName: "Debarghya Das", phone: null, role: "volunteer", monthlyPledge: 50, avatarColor: "lavender", paid: true },
  { id: uid(1, 11), fullName: "Dwija", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "peach", paid: true },
  { id: uid(1, 12), fullName: "Anirban Kar", phone: null, role: "organizer", monthlyPledge: 50, avatarColor: "sage", paid: true },
  { id: uid(1, 13), fullName: "Dipta Paul", phone: null, role: "organizer", monthlyPledge: 20, avatarColor: "blue", paid: false },
  { id: uid(1, 14), fullName: "Supriyo Roy", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "sand", paid: false },
  { id: uid(1, 15), fullName: "Supriyo Sarkar", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "lavender", paid: false },
  { id: uid(1, 16), fullName: "Unit Member 16", phone: null, role: "member", monthlyPledge: 20, avatarColor: "peach", paid: false },
  { id: uid(1, 17), fullName: "Ananya Kar", phone: null, role: "organizer", monthlyPledge: 20, avatarColor: "sage", paid: false },
  { id: uid(1, 18), fullName: "Joydev Adhikary", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "blue", paid: false },
  { id: uid(1, 19), fullName: "Anowar Hossain", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "sand", paid: false },
  { id: uid(1, 20), fullName: "Unit Member 20", phone: null, role: "member", monthlyPledge: 20, avatarColor: "lavender", paid: false },
  { id: uid(1, 21), fullName: "Pritam Ghosh", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "peach", paid: false },
  { id: uid(1, 22), fullName: "Hrithik Sen", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "sage", paid: false },
  { id: uid(1, 23), fullName: "Kaustubhi Singha", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "blue", paid: false },
  { id: uid(1, 24), fullName: "Shree Roy (শ্রী রায়)", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "sand", paid: false },
  { id: uid(1, 25), fullName: "Swarndeep Sen", phone: null, role: "admin", monthlyPledge: 100, avatarColor: "peach", paid: true },
  { id: uid(1, 26), fullName: "Avash Rajak", phone: null, role: "admin", monthlyPledge: 50, avatarColor: "sage", paid: true },
  { id: uid(1, 27), fullName: "Arindam Bhattacharya", phone: null, role: "organizer", monthlyPledge: 50, avatarColor: "blue", paid: true },
  { id: uid(1, 28), fullName: "Sreelekha Sarkar", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "lavender", paid: true },
  { id: uid(1, 29), fullName: "Nilanjan Roy", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "sand", paid: true },
  { id: uid(1, 30), fullName: "Debasmita Bhandari", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "peach", paid: true },
  { id: uid(1, 31), fullName: "Supriyo Mondal", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "sage", paid: true },
  { id: uid(1, 32), fullName: "Arnish Hossain", phone: null, role: "volunteer", monthlyPledge: 20, avatarColor: "blue", paid: true },
];

function createInitialState(): {
  profiles: Profile[];
  dues: DuesRecord[];
  events: UnitEvent[];
  procurements: Procurement[];
  donations: Donation[];
  circulars: Circular[];
  activities: Activity[];
} {
  const now = new Date();
  const year = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60000).toISOString();
  const upcoming = (days: number, hour: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };

  const people: Profile[] = REAL_MEMBERS.map((m, idx) => ({
    id: m.id,
    fullName: m.fullName,
    phone: m.phone,
    role: m.role,
    status: "active",
    monthlyPledge: m.monthlyPledge,
    avatarColor: m.avatarColor,
    unpaidMonths: m.paid ? 0 : 1,
    createdAt: new Date(year - 1, idx % 12, 10).toISOString(),
  }));

  const duesRecords: DuesRecord[] = [];
  let duesCounter = 1;

  for (const member of REAL_MEMBERS) {
    if (member.paid) {
      // Payment done: paid for all months up to current, plus 1 advance month for organizers & executive
      const maxMonth = ["admin", "organizer"].includes(member.role) ? Math.min(12, currentMonth + 1) : currentMonth;
      for (let m = 1; m <= maxMonth; m++) {
        duesRecords.push({
          id: uid(6, duesCounter++),
          memberId: member.id,
          month: m,
          year,
          amount: member.monthlyPledge,
          paymentMode: member.role === "admin" ? "upi" : duesCounter % 2 === 0 ? "cash" : "upi",
          collectedBy: DEMO_ADMIN_ID,
          paidAt: new Date(year, m - 1, 8).toISOString(),
        });
      }
    } else {
      // Payment due: paid past months up to currentMonth - 1, but current month is unpaid
      for (let m = 1; m < currentMonth; m++) {
        duesRecords.push({
          id: uid(6, duesCounter++),
          memberId: member.id,
          month: m,
          year,
          amount: member.monthlyPledge,
          paymentMode: "cash",
          collectedBy: DEMO_ADMIN_ID,
          paidAt: new Date(year, m - 1, 10).toISOString(),
        });
      }
    }
  }

  const unitEvents: UnitEvent[] = [
    {
      id: uid(2, 5),
      title: "Clean Mashkalaibari — Stop Furnace Emissions & River Dumping",
      description: "Grassroots citizen advocacy and environmental intervention to end toxic crematorium furnace smoke, open waste dumping in the riverbed, and municipal inaction at Mashkalaibari, Jalpaiguri.",
      location: "Mashkalaibari Crematorium & Neighbourhoods, Jalpaiguri",
      startsAt: "2026-11-03T08:00:00.000Z",
      category: "Campaign",
      volunteers: 18,
      image: "/images/field-reports/mashkalaibari/inspection-1.jpg",
      createdAt: "2026-11-03T08:00:00.000Z",
      isOngoing: true,
      progressPercent: 20,
      targetGoal: "Installation of automated Air Pollution Control System (APCS) & River Protection",
      milestones: [
        {
          id: "m-1",
          phase: 1,
          title: "Field Inspection & Photographic Fact-Finding",
          description: "On-site visit on 03/11/2026 with local youth; documented toxic emissions, resident distress, and 6 photographic evidence records.",
          status: "completed",
          completedDate: "03/11/2026",
        },
        {
          id: "m-2",
          phase: 2,
          title: "Citizen Alignment & Joint Committee Formation",
          description: "Convening neighbourhood meetings with conscious resident Babul Choudhury and local youth to formulate unity demands.",
          status: "in_progress",
        },
        {
          id: "m-3",
          phase: 3,
          title: "Technical Deputation to Municipality & SPCB",
          description: "Formal submission of engineering charter demanding wet scrubbers, high-stack filtration, and river waste containment.",
          status: "planned",
        },
        {
          id: "m-4",
          phase: 4,
          title: "Mass Citizen Petition & 500+ Signature Drive",
          description: "Neighbourhood awareness walk and mass signature collection across Jalpaiguri wards.",
          status: "planned",
        },
        {
          id: "m-5",
          phase: 5,
          title: "APCS Installation & Environmental Verification",
          description: "Independent citizen verification of furnace emission levels and restored riverfront cleanliness.",
          status: "planned",
        },
      ],
    },
    {
      id: uid(2, 6),
      title: "Save River Karala & Relocate Toxic Civic Dumping Ground",
      description: "Decisive grassroots environmental advocacy and citizen mobilization uniting Light of Science and Relief and Public Welfare Society. Successfully secured municipal budget sanction for comprehensive Karala river desiltation and initiated relocation proceedings for the hazardous municipal dumping ground away from town residential wards.",
      location: "Kotwali Thana More to Kadamtala & Municipality Office, Jalpaiguri",
      startsAt: "2026-06-05T09:30:00.000Z",
      category: "Campaign",
      volunteers: 35,
      image: "/images/field-reports/environment-day-2026/karala-rally-march.jpg",
      createdAt: "2026-06-05T09:30:00.000Z",
      isOngoing: false,
      progressPercent: 100,
      targetGoal: KARALA_RIVER_CAMPAIGN_DATA.targetGoal,
      milestones: KARALA_RIVER_MILESTONES,
    },
    {
      id: uid(2, 8),
      title: "Acharya Prafulla Chandra Ray Birth Anniversary & Assam Flood Relief Drive",
      description: "Observance of Acharya Prafulla Chandra Ray's birth anniversary by Light of Science Club at Kadamtala, followed by a joint humanitarian flood relief collection drive across Jalpaiguri town for flood-affected families in Assam in collaboration with Students' Action Front.",
      location: "Kadamtala More & Jalpaiguri Town, Jalpaiguri",
      startsAt: "2024-08-02T09:30:00.000Z",
      category: "Campaign",
      volunteers: 18,
      image: "/images/field-reports/prafulla-ray/prafulla-flood-relief-2.jpg",
      createdAt: "2024-08-02T09:30:00.000Z",
      isOngoing: false,
      progressPercent: 100,
      targetGoal: PRAFULLA_RAY_CAMPAIGN_DATA.targetGoal,
      milestones: PRAFULLA_RAY_MILESTONES,
    },
    {
      id: uid(2, 7),
      title: "Hands-on Workshop: Robotics and Artificial Intelligence with Sri Dhiman Sarkar",
      description: "Special interactive robotics and AI engineering workshop conducted by Sri Dhiman Sarkar (Associate Curator, National Science Museum & BSS State Executive Member). Focus on microcontroller interfacing, sensor logic, and ethical AI applications.",
      location: "Light of Science Club Room & Seminar Hall, Jalpaiguri",
      startsAt: "2026-10-10T10:00:00.000Z",
      category: "Workshop",
      volunteers: 24,
      image: "/images/field-reports/club-room-dhiman-session/session-dhiman-sarkar-1.jpg",
      createdAt: "2026-05-01T17:00:00.000Z",
      isOngoing: false,
      progressPercent: 40,
      targetGoal: "Practical Robotics & AI Literacy for School and College Cadres",
    },
  ];

  const procurementsList: Procurement[] = [
    { id: uid(3, 1), eventId: uid(2, 1), itemName: "Science demonstration kits", quantity: "4 kits", estimatedCost: 2400, actualCost: null, status: "needed", purchasedBy: null, purchasedAt: null, verifiedBy: null, verifiedAt: null, createdBy: uid(1, 6), createdAt: ago(35) },
    { id: uid(3, 2), eventId: uid(2, 1), itemName: "Printed outreach leaflets", quantity: "500 copies", estimatedCost: 800, actualCost: null, status: "needed", purchasedBy: null, purchasedAt: null, verifiedBy: null, verifiedAt: null, createdBy: DEMO_ADMIN_ID, createdAt: ago(90) },
    { id: uid(3, 3), eventId: uid(2, 1), itemName: "Extension boards & cables", quantity: "3 sets", estimatedCost: 1200, actualCost: 1080, status: "purchased", purchasedBy: uid(1, 3), purchasedAt: ago(75), verifiedBy: null, verifiedAt: null, createdBy: DEMO_ADMIN_ID, createdAt: ago(200) },
    { id: uid(3, 4), eventId: uid(2, 1), itemName: "Volunteer badges", quantity: "30 pieces", estimatedCost: 450, actualCost: 420, status: "verified", purchasedBy: uid(1, 6), purchasedAt: ago(300), verifiedBy: uid(1, 9), verifiedAt: ago(120), createdBy: DEMO_ADMIN_ID, createdAt: ago(480) },
    { id: uid(3, 5), eventId: uid(2, 3), itemName: "Reusable collection bags", quantity: "20 bags", estimatedCost: 600, actualCost: null, status: "needed", purchasedBy: null, purchasedAt: null, verifiedBy: null, verifiedAt: null, createdBy: uid(1, 9), createdAt: ago(260) },
    { id: uid(3, 6), eventId: uid(2, 1), itemName: "Drinking water canisters", quantity: "2 × 20 litres", estimatedCost: 200, actualCost: 180, status: "purchased", purchasedBy: DEMO_ADMIN_ID, purchasedAt: ago(180), verifiedBy: null, verifiedAt: null, createdBy: uid(1, 3), createdAt: ago(400) },
  ];

  const donationsList: Donation[] = [
    { id: uid(4, 1), donorName: "Jalpaiguri Science Club Patrons", donorPhone: null, amount: 5000, eventId: uid(2, 1), paymentMode: "upi", transactionRef: "UPI-4819-2041", receiptNo: `${identity.receiptPrefix}-${year}-001`, smsSent: true, receivedBy: DEMO_ADMIN_ID, createdAt: ago(25) },
    { id: uid(4, 2), donorName: `${identity.city} community supporters`, donorPhone: null, amount: 3500, eventId: uid(2, 1), paymentMode: "bank_transfer", transactionRef: "NEFT-9281-01", receiptNo: `${identity.receiptPrefix}-${year}-002`, smsSent: false, receivedBy: uid(1, 6), createdAt: ago(1500) },
    { id: uid(4, 3), donorName: "North Bengal Teachers Forum", donorPhone: null, amount: 1000, eventId: null, paymentMode: "cash", transactionRef: null, receiptNo: `${identity.receiptPrefix}-${year}-003`, smsSent: false, receivedBy: DEMO_ADMIN_ID, createdAt: ago(2800) },
    { id: uid(4, 4), donorName: "Friends of Science Jalpaiguri", donorPhone: null, amount: 6000, eventId: uid(2, 3), paymentMode: "bank_transfer", transactionRef: "IMPS-110293", receiptNo: `${identity.receiptPrefix}-${year}-004`, smsSent: true, receivedBy: uid(1, 3), createdAt: ago(4200) },
    { id: uid(4, 5), donorName: "Town School Science Circle", donorPhone: null, amount: 2000, eventId: null, paymentMode: "upi", transactionRef: "UPI-7712-4019", receiptNo: `${identity.receiptPrefix}-${year}-005`, smsSent: false, receivedBy: DEMO_ADMIN_ID, createdAt: ago(6000) },
    { id: uid(4, 6), donorName: "Local community collection", donorPhone: null, amount: 1000, eventId: uid(2, 1), paymentMode: "cash", transactionRef: null, receiptNo: `${identity.receiptPrefix}-${year}-006`, smsSent: false, receivedBy: uid(1, 9), createdAt: ago(7200) },
  ];

  const teamsCircularTitle = "Proposal for Constituting Operational Teams & Working Committees";
  const teamsCircularContent = `In accordance with the consensus of members present at the unit meeting held on March 22nd at the Light of Science club room, a formal proposal has been introduced to constitute operational teams for the smooth governance and execution of club activities. This proposal will be adopted as an official resolution based on the feedback and collective opinion of all members.

Any suggestions or recommendations regarding this proposal should be communicated privately to Swarndeep Sen. Everyone's active feedback and input are earnestly invited.

1. Office Team
• Arunabha Ghosh (In-charge)
• Hrithik Sen
• Pritam Ghosh
• Nilanjan Roy

2. Experiment Team
• Avash Rajak (In-charge)
• Sreelekha Sarkar
• Samarpan Chakraborty
• Joydev Adhikary
• Anirban Kar
• Arnish Hossain

3. Membership Team
• Ananya Kar (In-charge)
• Debasmita Bhandari
• Shree Roy
• Avash Rajak

4. Digital Team
• Arunabha Ghosh (In-charge)
• Soham Das
• Shree Roy
• Avash Rajak

5. Culture Team & Magazine
• Dipta Paul (In-charge)
• Hari Roy
• Kaustubhi Singha
• Kaushiki Ray
• Debasmita Bhandari

6. Sky Observation Team
• Anirban Kar (In-charge)
• Arunabha Ghosh
• Supriyo Mondal
• Sreelekha Sarkar

7. Research Team
• Arindam Bhattacharya (In-charge)
• Debarghya Biswas
• Samarpan Chakraborty
• Nilanjan Roy
• Sreelekha Sarkar
• Avash Rajak
• Anirban Kar

Kunal Roy (President, Light of Science · BSS State Executive) · Swarndeep Sen (Working President) · Pritam Sarkar (Secretary) · Avash Rajak (Joint Secretary)

───────────────────────────────
মূল বাংলা প্রস্তাব (Original Bengali Reference):
গত ২২শে মার্চ লাইট অফ সাইন্সের ক্লাব ঘরে অনুষ্ঠিত হওয়া মিটিংয়ে উপস্থিত সদস্যদের মত অনুসারে ক্লাবের কাজ সুষ্ঠুভাবে পরিচালনা করার কতগুলি টিম তৈরি করার প্রস্তাব এসেছে। ক্লাবের সকল সদস্যদের মতামতের ভিত্তিতে এই প্রস্তাব সিদ্ধান্ত হিসেবে গৃহীত হবে।

এই প্রস্তাব বিষয়ক যেকোন সাজেশন স্বর্ণদ্বীপ সেনের কাছে ব্যক্তিগত ভাবে পাঠাবেন। সকলের মতামত কাম্য।`;

  const mashkalaibariReportTitle = "Field Investigation: Mashkalaibari Crematorium Mismanagement & Furnace Emissions";
  const mashkalaibariReportContent = `DATE OF ON-SITE INSPECTION: November 3, 2026
LOCATION: Mashkalaibari Crematorium & Adjacent Neighbourhoods, Jalpaiguri
INSPECTED BY: Field Delegation, Light of Science (Breakthrough Science Society, Jalpaiguri Unit)

1. EXECUTIVE SUMMARY & FIELD FINDINGS
Following distress calls and complaints from local residents, a representative delegation from Light of Science, Jalpaiguri visited the Mashkalaibari cremation ground and neighbouring residential lanes on the morning of November 3, 2026. The inspection revealed alarming public health, civic, and environmental hazards:

• Toxic Furnace Emissions & Odour:
Incomplete combustion inside the crematorium furnace releases dense, foul-smelling smoke directly into residential quarters. Residents face severe respiratory distress, burning eyes, chronic headaches, and acute psychological trauma.

• Failure of Municipal "Patch-up" Maintenance:
Local conscious citizen Babul Choudhury, along with neighbourhood residents, had previously protested and petitioned Jalpaiguri Municipality. However, the civic body performed only superficial, temporary patch-up repairs. Within days of restart, the furnace relapsed into severe malfunction, leaving residents unprotected.

• Complete Absence of Waste Management:
There are no designated disposal bins or incinerators for ritual remnants. Used clothes, plastic wrappings, and bio-waste are dumped indiscriminately across the open grounds and into the adjacent riverbed, severely degrading the aquatic ecosystem.

• Jungle Overgrowth & Antisocial Activities:
Due to chronic municipal neglect, the rear crematorium grounds and adjoining burial areas are overgrown with thick jungle, providing shelter for antisocial elements and compromising neighbourhood safety.

2. UNIT ACTION PLAN & PROPOSED RESOLUTIONS
In light of this critical environmental and civic breakdown, Light of Science, Jalpaiguri resolves:
1. Convene an emergency meeting with local youth and resident representatives (Babul Choudhury and neighbours).
2. Form a joint "Mashkalaibari Anti-Pollution & Civic Health Committee".
3. Submit a technical deputation to Jalpaiguri Municipality & West Bengal Pollution Control Board demanding an automated Air Pollution Control System (APCS) with wet scrubber, proper chimney filtration, systematic solid waste management, and illumination of the premises.

───────────────────────────────
মূল বাংলা প্রতিবেদন (Original Bengali Field Report · 03/11/2026):
মাষকলাইবাড়ি শ্মশানের অব্যবস্থা ও চুল্লির দূষণ: স্থানীয় বাসিন্দাদের চরম দুর্ভোগ এবং ক্ষোভ

জলপাইগুড়ি: 
আজ সকালে ‘লাইট অফ সায়েন্স, জলপাইগুড়ি’-র পক্ষ থেকে মাশকালীবাড়ি শ্মশান ও তার পার্শ্ববর্তী পাড়াগুলোতে পরিদর্শনে যাওয়া হয়। এই পরিদর্শনের সময় স্থানীয় কিছু যুবকের সঙ্গে কথা বলে এক গুরুতর চিত্র সামনে এসেছে। এলাকাবাসীর অভিযোগ, শ্মশানের চুল্লির তীব্র গন্ধ এবং দূষণের কারণে সেখানে টেকা দায় হয়ে পড়েছে। এর ফলে সাধারণ মানুষের মনে মারাত্মক মানসিক চাপ সৃষ্টি হচ্ছে এবং নানা ধরনের শারীরিক সমস্যাও দেখা দিচ্ছে।

স্থানীয়দের জোরালো প্রতিবাদ ও পৌরসভার উদাসীনতা: 
এখানকারই এক সচেতন বাসিন্দা বাবুল চৌধুরী এবং এলাকার অন্যান্য পাড়াপ্রতিবেশীরা একসঙ্গে মিলে এর আগেও এই মাষকলাইবাড়ি শ্মশানের নানা অনিয়ম ও সমস্যার বিরুদ্ধে প্রতিবাদ জানিয়েছেন এবং পৌরসভার দ্বারস্থ হয়েছেন। কিন্তু দুঃখের বিষয় হলো, স্থানীয় বাসিন্দাদের এই সম্মিলিত প্রচেষ্টার পরেও সম্প্রতি চুল্লিটিকে আবারও কেবল সাময়িক মেরামত করা হয়েছে, কিন্তু এর থেকে খুব একটা রেহাই পাননি এলাকাবাসী। জোড়াতালি দিয়ে কাজ চালানোর কিছুদিন পরেই চুল্লির সেই পুরনো সমস্যা আবার ফিরে আসছে।

পরিদর্শনে উঠে আসা অন্যান্য গুরুতর সমস্যাগুলি: 
• বর্জ্য ব্যবস্থাপনার অভাব: শ্মশান চত্বরে আবর্জনা ফেলার কোনো নির্দিষ্ট বা স্থায়ী জায়গা নেই। ফলে মৃত মানুষের শেষকৃত্যের পর তাঁদের ব্যবহৃত কাপড়-চোপড় ও অন্যান্য সামগ্রী যত্রতত্র শ্মশান চত্বরে ও নদীতে ফেলে দেওয়া হচ্ছে, যা পরিবেশকে মারাত্মকভাবে নোংরা করছে।
• জঙ্গল ও ঝোপঝাড়: সঠিক রক্ষণাবেক্ষণ ও পরিচর্যার অভাবে শ্মশানের পেছনের চত্বর এবং কবরস্থান চত্বরটি আজ ঘন জঙ্গলে ও ঝোপঝাড়ে ভরে গেছে।
• অসামাজিক কার্যকলাপ: স্থানীয় বাসিন্দাদের অভিযোগ, এই অবহেলার সুযোগ নিয়ে শ্মশান ও কবরস্থানের চত্বরে নানা ধরনের অসামাজিক কাজকর্মও মাথাচাড়া দিয়ে উঠছে, যা এলাকার সামগ্রিক নিরাপত্তার পরিবেশকে গুরুতরভাবে বিঘ্নিত করছে।

এমতাবস্থায় আমরা কীভাবে বিষয়টা দেখবো? এবিষয়ে একটা মিটিং করলে ভালো হয়।`;

  const dhimanSessionTitle = "Club Room Deliberations: Contemporary Science Movement & Future Action Resolutions with Sri Dhiman Sarkar";
  const dhimanSessionContent = `VENUE: Light of Science Club Room, Jalpaiguri
DATE: May 1, 2026 (০১|০৫|২০২৬)
SPECIAL GUEST: Sri Dhiman Sarkar (Associate Curator, National Science Museum; State Executive Committee Member, Breakthrough Science Society; Former Secretary, Light of Science)

============================================================
মূল কার্যবিবরণী ও সিদ্ধান্তসমূহ (ORIGINAL PROCEEDINGS):
============================================================
আমাদের আজকের ক্লাব ঘরে আসরের কিছু মুহুর্ত। উপস্থিত ছিলেন ব্রেকথ্রু সায়েন্স সোসাইটির রাজ্য কমিটির কার্যকরী সদস্য ও ক্লাবের পূর্বতন সম্পাদক শ্রী ধীমান সরকার। বিজ্ঞানের সমসাময়িক উন্নতি ও আজকের বিজ্ঞান আন্দোলন নিয়ে আলোচনা হয়। আগামীতে এই প্রক্রিয়ায় কাজ এগিয়ে নিয়ে যাওয়ার উদ্যোগে কিছু সিদ্ধান্ত হয়:

১| AI ডেটা সেন্টার এবং মানুষ ও পরিবেশের ওপর প্রভাব নিয়ে সেমিনার করা হবে।
২| Emotional Quotient এর ওপর সেমিনার করা হবে।
৩| ডায়না চা বাগানে হাতে কলমে বিজ্ঞান ও কুসংস্কার বিরোধী প্রদর্শনী হবে।
৪| অক্টোবর মাসে Robotics and AI নিয়ে ওয়ার্কশপ হবে। উপস্থিত থাকবেন National Science Museum এর Associate Curator এবং ব্রেকথ্রু সায়েন্স সোসাইটির রাজ্য কমিটির কার্যকরী সদস্য শ্রী ধীমান সরকার।

উপস্থিত ছিলেন ক্লাবের সভাপতি কুণাল রায়, কার্যকরী সভাপতি স্বর্ণদীপ সেন, সম্পাদক প্রীতম সরকার ও যুগ্ম সহ সম্পাদক আভাস রজক, অনির্বাণ কর সহ ক্লাবের কার্যকরী সদস্যা ও সদস্যবৃন্দ।

০১|০৫|২০২৬

============================================================
EXECUTIVE SUMMARY & ACTION RESOLUTIONS:
============================================================
1. Seminar on AI Data Centers: Analysis of computational infrastructure energy demands, water footprint, carbon intensity, and ecological impact on local human communities.
2. Seminar on Emotional Quotient (EQ): Scientific perspective on emotional resilience, mental health, and humanist psychology for student and youth cadres.
3. Diana Tea Estate Demonstration: Grassroots hands-on science experiments and anti-superstition laboratory demonstrations for tea garden plantation workers and tribal communities in Dooars.
4. October 2026 Robotics & AI Workshop: Multi-day hands-on engineering and applied intelligence workshop conducted in person by Associate Curator Sri Dhiman Sarkar.

EXECUTIVE ROLL PRESENT:
• Kunal Roy (President, Light of Science & BSS State Executive Member)
• Swarndeep Sen (Working President)
• Pritam Sarkar (Secretary)
• Avash Rajak (Joint Secretary)
• Anirban Kar (Joint Secretary)
• Executive Council members, student and youth cadres`;

  const prafullaReportTitle = "Field Action Report: Acharya Prafulla Chandra Ray Birth Anniversary & Assam Flood Relief Drive";
  const prafullaReportContent = `LOCATION: Kadamtala More & Jalpaiguri Town
DATE: August 2, 2024
ORGANIZED BY: Light of Science (Breakthrough Science Society, Jalpaiguri Unit) in joint collaboration with Students' Action Front

1. COMMEMORATION OF ACHARYA P. C. RAY:
The birth anniversary of the father of Indian chemical science and pioneering social reformer Acharya Prafulla Chandra Ray was observed with floral tributes and scientific remembrance at Kadamtala More, Jalpaiguri.

2. ASSAM FLOOD RELIEF HUMANITARIAN DRIVE:
In upholding Acharya Ray's lifelong conviction that scientific knowledge must actively alleviate human suffering during disasters, Light of Science Club and Students' Action Front organized a joint town-wide relief fund collection drive for flood-affected families in Assam.

3. CADRE MOBILIZATION & TOWN COLLECTION:
Student and youth volunteers carrying collection cartons and appeal flyers engaged commuters, e-rickshaw passengers, and shopkeepers across Kadamtala, Santpara, and main market corridors.

4. LEADERSHIP PRESENT:
• Kunal Roy (President, Light of Science)
• Pritam Sarkar (Secretary, Light of Science)
• Dipta Paul (Joint Secretary, Light of Science)
• Avash Rajak (Joint Secretary, Light of Science)
Along with student activists of Students' Action Front and unit volunteers.

───────────────────────────────

জলপাইগুড়ি শহরে ব্রেকথ্রু সায়েন্স সোসাইটির ইউনিট লাইট অফ সায়েন্স ক্লাবের পক্ষ থেকে আচার্য্য প্রফুল্ল চন্দ্র রায়ের জন্মদিবস পালন করা হয় এবং পরবর্তীতে স্টুডেন্টস অ্যাকশন ফ্রন্টের যৌথ উদ্যোগে আসামের বন্যাত্রান সংগ্রহ করা হয়। উপস্থিত ছিলেন লাইট অফ সায়েন্স ক্লাবের সভাপতি কুণাল রায় ও সম্পাদক প্রীতম সরকার, সহ সম্পাদক দীপ্ত পাল ও আভাস রজক।`;

  const circularsList: Circular[] = [
    {
      id: uid(5, 8),
      title: prafullaReportTitle,
      content: prafullaReportContent,
      category: "Campaign report",
      pinned: true,
      authorId: uid(1, 3),
      createdAt: "2024-08-02T10:00:00.000Z",
    },
    {
      id: uid(5, 7),
      title: dhimanSessionTitle,
      content: dhimanSessionContent,
      category: "Unit circular",
      pinned: true,
      authorId: uid(1, 3),
      createdAt: "2026-05-01T17:00:00.000Z",
    },
    {
      id: uid(5, 6),
      title: "Field Action Report: World Environment Day Rally for Karala River & Civic Dumping Ground",
      content: `LOCATION: Jalpaiguri (Kotwali Thana More to Kadamtala)\nDATE: June 5, 2026\nORGANIZED BY: Light of Science (Breakthrough Science Society, Jalpaiguri Unit) in solidarity with Relief and Public Welfare Society\n\n1. KEY ENVIRONMENTAL DEMANDS:\n• Complete ecological restoration, desiltation, and sewage prevention for River Karala.\n• Immediate relocation and scientific management of the open-air toxic municipal dumping ground away from town residential wards.\n\n2. RALLY SUMMARY:\nA massive youth and citizens' rally marched from Thana More to Kadamtala carrying scientific placards and banners ("Love the Earth, It's our Home", "There is no Planet B", "চাই বৈজ্ঞানিক বর্জ্য নিয়ন্ত্রণ", "করলা আমাদের মা, তাকে রক্ষা করা আমাদের কর্তব্য").\n\n3. ADDRESSES & SOLIDARITY:\n• Avash Rajak (Joint Secretary, Light of Science): Addressed administrative negligence and called for scientific desiltation.\n• Swarndeep Sen (Acting President, Light of Science): Highlighted severe respiratory and groundwater risks of municipal dumping.\n• Kunal Roy (President, Light of Science): Emphasized continuous civic scientific vigilance beyond symbolic annual observance.\n• Aditi Chowdhury addressed the gathering.`,
      category: "Campaign report",
      pinned: true,
      authorId: uid(1, 26),
      createdAt: "2026-06-05T10:00:00.000Z",
    },
    { id: uid(5, 5), title: mashkalaibariReportTitle, content: mashkalaibariReportContent, category: "Campaign report", pinned: true, authorId: DEMO_ADMIN_ID, createdAt: "2026-11-03T08:00:00.000Z" },
    { id: uid(5, 4), title: teamsCircularTitle, content: teamsCircularContent, category: "Unit circular", pinned: true, authorId: uid(1, 3), createdAt: ago(30) },
    { id: uid(5, 1), title: unitCircularTitle, content: unitCircularContent, category: "Unit circular", pinned: false, authorId: DEMO_ADMIN_ID, createdAt: ago(180) },
    { id: uid(5, 2), title: "February unit meeting: agenda & updates", content: "The next unit meeting will cover:\n\n1. Review of recent outreach activities\n2. Membership dues and treasury report\n3. Procurement and volunteer coordination\n4. Upcoming environmental campaign\n\nMembers can pay dues by cash, UPI, or bank transfer during the meeting. Advance contributions are welcome, with a minimum of ₹20 per month.", category: "Meeting agenda", pinned: false, authorId: uid(1, 6), createdAt: ago(1560) },
    { id: uid(5, 3), title: "New in the archive: demonstration handbook", content: "The volunteer resource archive now includes a practical guide for science demonstrations. It covers planning, participant safety, explaining evidence, and encouraging questions.\n\nVisit Science resources to explore the handbook, environmental outreach notes, and the conference poster archive.", category: "Resource update", pinned: false, authorId: uid(1, 3), createdAt: ago(3200) },
  ];

  const activitiesList: Activity[] = [
    { id: uid(7, 1), type: "dues", title: "Membership contribution recorded", description: "Arunabha Ghosh collected monthly dues from Utsav Sen.", actorId: DEMO_ADMIN_ID, targetId: uid(1, 2), amount: 50, createdAt: ago(25) },
    { id: uid(7, 2), type: "procurement", title: "Science demonstration kits needed", description: "Samarpan added 4 kits to tomorrow’s outreach checklist.", actorId: uid(1, 6), targetId: uid(3, 1), amount: null, createdAt: ago(35) },
    { id: uid(7, 3), type: "dues", title: "Membership dues collected", description: "Pritam Sarkar paid his monthly contribution via UPI.", actorId: DEMO_ADMIN_ID, targetId: null, amount: 50, createdAt: ago(55) },
    { id: uid(7, 4), type: "purchase", title: "Extension boards purchased", description: "Pritam logged the exact spend. Ready for peer verification.", actorId: uid(1, 3), targetId: uid(3, 3), amount: 1080, createdAt: ago(75) },
    { id: uid(7, 5), type: "verified", title: "Volunteer badges verified", description: "Udita verified Samarpan’s purchase at the venue. Complete!", actorId: uid(1, 9), targetId: uid(3, 4), amount: 420, createdAt: ago(120) },
  ];

  return {
    profiles: people,
    dues: duesRecords,
    events: unitEvents,
    procurements: procurementsList,
    donations: donationsList,
    circulars: circularsList,
    activities: activitiesList,
  };
}

let inMemoryState: ReturnType<typeof createInitialState> | null = null;

export function getInMemoryState() {
  if (!inMemoryState) {
    inMemoryState = createInitialState();
  }
  return inMemoryState;
}

export function resetInMemoryState() {
  inMemoryState = createInitialState();
  return inMemoryState;
}

const demoGoogle = new Map<string, string>([
  [DEMO_ADMIN_ID, "demo.admin@example.org"],
]);
const demoIdempotency = new Map<string, { action: string; message: string; receiptId?: string; receiptNo?: string; createdAt: number }>();

export function getDemoWorkspace(userId?: string): WorkspaceData {
  const state = getInMemoryState();
  const foundUser = userId ? state.profiles.find((p) => p.id === userId) : undefined;

  // 1. PUBLIC VISITOR (Unauthenticated)
  // Hidden means the server never sends it
  if (!foundUser) {
    return JSON.parse(JSON.stringify({
      profiles: [],
      dues: [],
      events: state.events,
      procurements: [],
      donations: [],
      circulars: state.circulars.filter((c) => c.category === "Campaign report" || c.pinned),
      activities: [],
      currentUserId: "",
      currentUserRole: "guest",
      openingBalance: 0,
      memberCount: state.profiles.length,
    })) as WorkspaceData;
  }

  const role = foundUser.role as Role;
  const isExecutive = role === "admin";
  const isVolunteerOrOrganizer = role === "volunteer" || role === "organizer";

  // 2. MEMBER ROSTER PROJECTION
  // - Executive: Names, roles, plus phones, pledges, and arrears
  // - Member & Volunteer: Names, roles only. No phones! Other members' payment status is never revealed.
  const people = state.profiles.map((p) => ({
    id: p.id,
    fullName: p.fullName,
    phone: isExecutive || p.id === foundUser.id ? p.phone : null,
    role: p.role,
    status: p.id === foundUser.id ? p.status : "active",
    monthlyPledge: isExecutive || p.id === foundUser.id ? p.monthlyPledge : 0,
    avatarColor: p.avatarColor,
    unpaidMonths: isExecutive || p.id === foundUser.id ? p.unpaidMonths : 0,
    createdAt: p.createdAt,
    hasGoogleLinked: Boolean(demoGoogle.get(p.id) || p.googleEmail),
    googleEmail: p.id === userId ? (demoGoogle.get(p.id) || p.googleEmail || null) : (demoGoogle.get(p.id) || p.googleEmail) ? "Linked" : null,
    isMinor: Boolean(p.isMinor),
  }));

  // 3. DUES PROJECTION
  // - Executive: Full 12-month treasury matrix of everyone's dues and who owes
  // - Volunteer & Member: Own dues only!
  const projectedDues = isExecutive
    ? state.dues
    : state.dues.filter((d) => d.memberId === foundUser.id);

  // 4. DONATIONS PROJECTION
  // - Executive: Full donation register
  // - Volunteer & Member: Empty
  const projectedDonations = isExecutive ? state.donations : [];

  // 5. PROCUREMENTS PROJECTION
  // - Executive & Volunteer / Organizer: Event shopping checklist & spend
  // - Member: Empty
  const projectedProcurements = (isExecutive || isVolunteerOrOrganizer) ? state.procurements : [];

  // 6. CIRCULARS & NOTICES PROJECTION
  const projectedCirculars = state.circulars;

  // 7. ACTIVITY LOG PROJECTION
  const projectedActivities = isExecutive ? state.activities : [];

  const claimCodesList: ClaimCode[] = isExecutive
    ? Array.from(demoClaimCodesStore.values()).map((c) => {
        const mem = state.profiles.find((p) => p.id === c.memberId);
        return {
          id: c.id,
          memberId: c.memberId,
          memberName: mem?.fullName || "Unit Member",
          expiresAt: c.expiresAt.toISOString(),
          claimedAt: c.claimedAt ? c.claimedAt.toISOString() : null,
          claimedByGoogleSub: c.claimedByGoogleSub || null,
          createdAt: c.createdAt.toISOString(),
        };
      })
    : [];

  return JSON.parse(JSON.stringify({
    profiles: people,
    dues: projectedDues,
    events: state.events,
    procurements: projectedProcurements,
    donations: projectedDonations,
    circulars: projectedCirculars,
    activities: projectedActivities,
    currentUserId: foundUser.id,
    currentUserRole: role,
    openingBalance: isExecutive ? DEMO_OPENING_BALANCE : 0,
    claimCodes: isExecutive ? claimCodesList : undefined,
    applications: isExecutive ? demoApplicationsStore : undefined,
  })) as WorkspaceData;
}

export const demoApplicationsStore: MembershipApplication[] = [];

export async function executeDemoAction(action: string, body: any, currentUserId: string): Promise<{ message: string; receiptId?: string; receiptNo?: string; nextUser?: string; claimCode?: string }> {
  const state = getInMemoryState();
  const isPublicAction = ["claimInviteCode", "applyToJoin"].includes(action);
  const foundUser = state.profiles.find((p) => p.id === currentUserId);
  if (!isPublicAction && !foundUser) {
    throw new Error("Please log in to the workspace with your member account.");
  }
  const user = foundUser || state.profiles[0];

  const idempotencyKey = typeof body.idempotencyKey === "string" && body.idempotencyKey.trim() ? body.idempotencyKey.trim() : null;
  if (idempotencyKey) {
    const cached = demoIdempotency.get(idempotencyKey);
    if (cached) {
      return {
        message: `${cached.message} (idempotent duplicate request)`,
        receiptId: cached.receiptId,
        receiptNo: cached.receiptNo,
        nextUser: foundUser ? foundUser.id : "",
      };
    }
  }

  let message = "Action completed.";
  let receiptId: string | undefined;
  let receiptNo: string | undefined;
  let nextUser = foundUser ? foundUser.id : "";
  let generatedCode: string | undefined;

  switch (action) {
    case "logout": {
      nextUser = "";
      message = "You have logged out of the unit workspace.";
      break;
    }
    case "issueClaimCode": {
      if (user.role !== "admin") throw new Error("Only unit executives can issue member invite codes.");
      const target = state.profiles.find((p) => p.id === body.memberId);
      if (!target) throw new Error("Member profile not found.");
      const { code, hash } = generateClaimCode();
      const codeId = uid(9, demoClaimCodesStore.size + 1);
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days
      demoClaimCodesStore.set(hash, {
        id: codeId,
        codeHash: hash,
        memberId: target.id,
        issuedBy: user.id,
        expiresAt,
        createdAt: new Date(),
      });
      generatedCode = code;
      message = `Single-use code issued for ${target.fullName}: ${code}. Valid for 14 days. Hand this over in person.`;
      nextUser = user.id;
      break;
    }
    case "claimInviteCode": {
      const codeInput = String(body.code || "").trim();
      const normalized = normalizeCode(codeInput);
      if (normalized.length !== 8) throw new Error("Please enter a valid 8-character member code (like XXXX-XXXX).");
      const hash = hashClaimCode(normalized);
      const record = demoClaimCodesStore.get(hash);
      if (!record) {
        throw new Error("Invalid or unrecognised invite code. Please check with unit secretary Arunabha Ghosh.");
      }
      if (record.claimedAt || record.claimedByGoogleSub) {
        throw new Error("This invite code has already been claimed and can no longer be used.");
      }
      if (record.expiresAt.getTime() < Date.now()) {
        throw new Error("This invite code expired after 14 days. Please ask an executive for a new code.");
      }
      const target = state.profiles.find((p) => p.id === record.memberId);
      if (!target) throw new Error("Associated member profile not found.");
      record.claimedAt = new Date();
      record.claimedByGoogleSub = String(body.googleSub || "demo_google_sub");
      target.hasGoogleLinked = true;
      target.googleEmail = String(body.googleEmail || "member@gmail.com");
      demoGoogle.set(target.id, target.googleEmail);
      nextUser = target.id;
      message = `Welcome to Breakthrough Science Society, ${target.fullName}! Your Google account is now linked.`;
      break;
    }
    case "unlinkGoogle": {
      if (user.role !== "admin") throw new Error("Only unit executives can unlink Google accounts.");
      const target = state.profiles.find((p) => p.id === body.memberId);
      if (!target) throw new Error("Member not found.");
      target.hasGoogleLinked = false;
      target.googleEmail = null;
      demoGoogle.delete(target.id);
      // Invalidate any existing codes
      for (const [hash, record] of demoClaimCodesStore.entries()) {
        if (record.memberId === target.id) {
          demoClaimCodesStore.delete(hash);
        }
      }
      message = `Google account unlinked for ${target.fullName}. A fresh invite code can now be issued.`;
      nextUser = user.id;
      break;
    }
    case "applyToJoin": {
      const fullName = String(body.fullName || "").trim();
      const phone = String(body.phone || "").trim();
      const reason = String(body.reason || "").trim();
      const isMinor = Boolean(body.isMinor);
      const guardianName = body.guardianName ? String(body.guardianName).trim() : null;
      if (!fullName) throw new Error("Please enter your full name.");
      if (!phone) throw new Error("Please enter your phone number.");
      if (!reason) throw new Error("Please share a short reason why you would like to join.");
      const newApp: MembershipApplication = {
        id: uid(8, demoApplicationsStore.length + 1),
        googleSub: String(body.googleSub || "demo_pending_sub"),
        googleEmail: String(body.googleEmail || "applicant@gmail.com"),
        fullName,
        phone,
        isMinor,
        guardianName,
        reason,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      demoApplicationsStore.unshift(newApp);
      message = "Your membership application has been received. Unit executives will review and approve your request.";
      break;
    }
    case "reviewApplication": {
      if (user.role !== "admin") throw new Error("Only unit executives can review membership applications.");
      const appId = String(body.applicationId);
      const app = demoApplicationsStore.find((a) => a.id === appId);
      if (!app) throw new Error("Application not found.");
      const status = body.status === "approved" ? "approved" : "rejected";
      app.status = status;
      if (status === "approved") {
        // Enrol new member
        const newMemberId = uid(1, state.profiles.length + 1);
        const newProfile: Profile = {
          id: newMemberId,
          fullName: app.fullName,
          phone: app.phone,
          role: "member",
          status: "active",
          monthlyPledge: 20,
          avatarColor: ["peach", "sage", "blue", "lavender"][state.profiles.length % 4],
          unpaidMonths: 0,
          createdAt: new Date().toISOString(),
          hasGoogleLinked: true,
          googleEmail: app.googleEmail,
          isMinor: app.isMinor,
        };
        state.profiles.push(newProfile);
        demoGoogle.set(newMemberId, app.googleEmail);
        message = `Application approved! ${app.fullName} has been enrolled as a unit member.`;
      } else {
        message = `Application from ${app.fullName} was rejected.`;
      }
      nextUser = user.id;
      break;
    }
    case "checkMemberDues": {
      if (!user) throw new Error("Please log in to look up dues.");
      if (user.role === "member" && body.memberId !== user.id) {
        throw new Error("Members may only inspect their own dues.");
      }
      const target = state.profiles.find((p) => p.id === body.memberId);
      if (!target) throw new Error("Member not found.");
      return {
        message: `Status for ${target.fullName}: Pledge ₹${target.monthlyPledge}/mo, ${target.unpaidMonths} months unpaid.`,
        nextUser: user.id,
      };
    }
    case "collectDues": {
      const member = state.profiles.find((p) => p.id === body.memberId);
      if (!member) throw new Error("Member not found.");
      const total = Number(body.amount) || 20;
      if (total < 20) throw new Error("Contribution must be at least ₹20.");
      const monthly = Number(body.monthlyAmount) || 20;
      let m = Number(body.month) || 1;
      let y = Number(body.year) || new Date().getFullYear();
      if (m < 1 || m > 12) throw new Error("Month must be between 1 and 12.");

      // Prevent double-booking on network retries
      const isTargetMonthPaid = state.dues.some((d) => d.memberId === body.memberId && d.month === m && d.year === y);
      if (isTargetMonthPaid) {
        const recent = state.dues.find(
          (d) => d.memberId === body.memberId && d.month === m && d.year === y &&
                 Date.now() - new Date(d.paidAt).getTime() < 30000
        );
        if (recent) {
          message = `₹${total} already recorded (idempotent retry).`;
          break;
        }
        throw new Error(`Dues for ${m}/${y} are already recorded for this member. Please refresh the dues ledger.`);
      }

      let remaining = total;
      let count = 0;
      while (remaining > 0 && count < 24) {
        if (m < 1 || m > 12) throw new Error("Invalid dues month.");
        if (!state.dues.some((d) => d.memberId === body.memberId && d.month === m && d.year === y)) {
          const amount = Math.min(monthly, remaining);
          state.dues.push({
            id: uid(6, state.dues.length + 1),
            memberId: body.memberId,
            month: m,
            year: y,
            amount,
            paymentMode: body.paymentMode || "cash",
            collectedBy: user.id,
            paidAt: new Date().toISOString(),
            idempotencyKey,
          });
          remaining -= amount;
          count++;
        }
        m = m === 12 ? 1 : m + 1;
        if (m === 1) y++;
      }
      if (member) {
        member.unpaidMonths = 0;
        member.status = "active";
      }
      message = `₹${total} recorded across ${count} month(s).`;
      state.activities.unshift({
        id: uid(7, state.activities.length + 1),
        type: "dues",
        title: "Membership dues collected",
        description: `${member?.fullName || "Member"} contributed ₹${total}. Collected by ${user.fullName}.`,
        actorId: user.id,
        targetId: body.memberId,
        amount: total,
        createdAt: new Date().toISOString(),
      });
      break;
    }
    case "addDonation": {
      if (!["admin", "organizer", "volunteer"].includes(user.role)) {
        throw new Error("Only signed-in unit collectors can record donations and issue receipts.");
      }
      const amount = Number(body.amount) || 500;
      const donationId = uid(4, state.donations.length + 1);
      const newDonation: Donation = {
        id: donationId,
        donorName: body.donorName || "Supporter",
        donorPhone: body.donorPhone || null,
        amount,
        eventId: body.eventId || null,
        paymentMode: body.paymentMode || "cash",
        transactionRef: body.transactionRef || null,
        receiptNo: `${identity.receiptPrefix}-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        smsSent: false,
        receivedBy: user.id,
        idempotencyKey,
        createdAt: new Date().toISOString(),
      };
      state.donations.unshift(newDonation);
      receiptId = donationId;
      receiptNo = newDonation.receiptNo;
      message = "Donation recorded. Shareable receipt is ready.";
      state.activities.unshift({
        id: uid(7, state.activities.length + 1),
        type: "donation",
        title: "New donation recorded",
        description: `${newDonation.donorName} contributed ₹${amount}.`,
        actorId: user.id,
        targetId: donationId,
        amount,
        createdAt: new Date().toISOString(),
      });
      break;
    }
    case "sendSms": {
      const donation = state.donations.find((d) => d.id === body.id);
      if (donation) {
        if (body.phone) donation.donorPhone = String(body.phone).trim();
        try {
          const res = await sendDonationSms({
            donorName: donation.donorName,
            donorPhone: donation.donorPhone,
            amount: donation.amount,
            receiptNo: donation.receiptNo,
            receiptId: donation.id,
          });
          if (!res.simulated && res.success) {
            donation.smsSent = true;
          }
          message = res.message;
        } catch (err) {
          message = err instanceof Error ? err.message : `SMS dispatch recorded for ${donation.receiptNo}.`;
        }
      }
      break;
    }
    case "addProcurement": {
      const newItem: Procurement = {
        id: uid(3, state.procurements.length + 1),
        eventId: body.eventId,
        itemName: body.itemName,
        quantity: body.quantity || "1",
        estimatedCost: Number(body.estimatedCost) || 0,
        actualCost: null,
        status: "needed",
        purchasedBy: null,
        purchasedAt: null,
        verifiedBy: null,
        verifiedAt: null,
        createdBy: user.id,
        createdAt: new Date().toISOString(),
      };
      state.procurements.unshift(newItem);
      message = "Item added to the procurement checklist.";
      state.activities.unshift({
        id: uid(7, state.activities.length + 1),
        type: "procurement",
        title: `${newItem.itemName} needed`,
        description: `${user.fullName} added ${newItem.itemName} to event checklist.`,
        actorId: user.id,
        targetId: newItem.id,
        amount: null,
        createdAt: new Date().toISOString(),
      });
      break;
    }
    case "purchase": {
      const item = state.procurements.find((p) => p.id === body.id);
      if (item) {
        item.status = "purchased";
        item.actualCost = Number(body.actualCost) || item.estimatedCost;
        if (body.receiptPhotoUrl && typeof body.receiptPhotoUrl === "string") {
          item.receiptPhotoUrl = body.receiptPhotoUrl;
        }
        item.purchasedBy = user.id;
        item.purchasedAt = new Date().toISOString();
        message = "Purchase recorded. Ready for peer verification.";
        state.activities.unshift({
          id: uid(7, state.activities.length + 1),
          type: "purchase",
          title: `${item.itemName} purchased`,
          description: `${user.fullName} logged spend of ₹${item.actualCost}.`,
          actorId: user.id,
          targetId: item.id,
          amount: item.actualCost,
          createdAt: new Date().toISOString(),
        });
      }
      break;
    }
    case "verify": {
      const item = state.procurements.find((p) => p.id === body.id);
      if (item) {
        if (item.purchasedBy === user!.id) {
          throw new Error("A different volunteer must verify your purchase.");
        }
        item.status = "verified";
        item.verifiedBy = user!.id;
        item.verifiedAt = new Date().toISOString();
        message = "Item verified and closed by peer.";
        state.activities.unshift({
          id: uid(7, state.activities.length + 1),
          type: "verified",
          title: `${item.itemName} verified`,
          description: `${user!.fullName} peer-verified the purchase at venue.`,
          actorId: user!.id,
          targetId: item.id,
          amount: item.actualCost,
          createdAt: new Date().toISOString(),
        });
      }
      break;
    }
    case "addMember": {
      const memberId = uid(1, state.profiles.length + 1);
      const isMinor = Boolean(body.isMinor);
      const newMember: Profile = {
        id: memberId,
        fullName: body.fullName,
        phone: body.phone || null,
        role: body.role || "member",
        status: "active",
        monthlyPledge: Number(body.monthlyPledge) || 20,
        avatarColor: "sage",
        unpaidMonths: 0,
        createdAt: new Date().toISOString(),
        isMinor,
      };
      state.profiles.push(newMember);

      const { code, hash } = generateClaimCode();
      const codeId = uid(9, demoClaimCodesStore.size + 1);
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      demoClaimCodesStore.set(hash, {
        id: codeId,
        codeHash: hash,
        memberId,
        issuedBy: user.id,
        expiresAt,
        createdAt: new Date(),
      });
      generatedCode = code;
      message = `Welcome! ${newMember.fullName} added. Single-use invite code: ${code}. Hand this over in person.`;
      break;
    }
    case "createEvent": {
      const newEvent: UnitEvent = {
        id: uid(2, state.events.length + 1),
        title: body.title,
        description: body.description || "",
        location: body.location || identity.city,
        startsAt: new Date(body.startsAt).toISOString(),
        category: body.category || "Outreach",
        volunteers: 0,
        image: "/images/science-outreach.jpg",
        createdAt: new Date().toISOString(),
      };
      state.events.unshift(newEvent);
      message = "Event published.";
      break;
    }
    case "publishCircular": {
      const newCircular: Circular = {
        id: uid(5, state.circulars.length + 1),
        title: body.title,
        content: body.content,
        category: body.category || "Unit circular",
        pinned: Boolean(body.pinned),
        authorId: user.id,
        createdAt: new Date().toISOString(),
      };
      state.circulars.unshift(newCircular);
      message = "Circular published to notice board.";
      break;
    }
  }

  if (idempotencyKey) {
    demoIdempotency.set(idempotencyKey, { action, message, receiptId, receiptNo, createdAt: Date.now() });
  }

  return { message, receiptId, receiptNo, nextUser, claimCode: generatedCode };
}
