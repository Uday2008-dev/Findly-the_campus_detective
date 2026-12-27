"""Seed realistic campus data so FINDLY works beautifully out of the box."""
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models import Claim, Item, PointLedger, User
from app.security import hash_password
from app.services.matching import run_matching_for_item, similarity_text_score
from app.services.radar import create_notification, dispatch_match_alerts


def _ago(hours: float) -> datetime:
    return (datetime.now(timezone.utc) - timedelta(hours=hours)).replace(tzinfo=None)


def seed_database(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    demo_password = hash_password("findly123")

    users = [
        User(
            name="Aarav Mehta",
            email="aarav@findly.app",
            password_hash=demo_password,
            campus_zone="Kalam Hostel",
            bio="CS Junior & IIT Patna tech desk volunteer. Happy to help get lost gear home.",
            avatar_color="#0F766E",
            good_samaritan_score=365,
            items_reported=6,
            items_found_reported=5,
            items_returned=3,
            successful_claims=1,
            radar_enabled=True,
            radar_radius_km=2.5,
        ),
        User(
            name="Priya Sharma",
            email="priya@findly.app",
            password_hash=demo_password,
            campus_zone="Asima Hostel",
            bio="Grad student at IIT Patna. Always scanning Central Library desks before closing.",
            avatar_color="#1D4ED8",
            good_samaritan_score=240,
            items_reported=5,
            items_found_reported=4,
            items_returned=2,
            successful_claims=0,
            radar_enabled=True,
            radar_radius_km=2.0,
        ),
        User(
            name="Rohan Kulkarni",
            email="rohan@findly.app",
            password_hash=demo_password,
            campus_zone="Aryabhatta Hostel",
            bio="Sports council captain and late-night Banjara regular.",
            avatar_color="#B45309",
            good_samaritan_score=145,
            items_reported=4,
            items_found_reported=2,
            items_returned=1,
            successful_claims=1,
            radar_enabled=True,
            radar_radius_km=2.5,
        ),
        User(
            name="Ananya Nair",
            email="ananya@findly.app",
            password_hash=demo_password,
            campus_zone="Block 3 (Academic)",
            bio="Robotics club lead. If it has cables or stickers, I probably spotted it.",
            avatar_color="#6D28D9",
            good_samaritan_score=85,
            items_reported=3,
            items_found_reported=2,
            items_returned=0,
            successful_claims=1,
            radar_enabled=True,
            radar_radius_km=3.0,
        ),
        User(
            name="Kabir Joshi",
            email="kabir@findly.app",
            password_hash=demo_password,
            campus_zone="C.V. Raman Hostel",
            bio="Photography enthusiast & campus cyclist around Bihta.",
            avatar_color="#BE123C",
            good_samaritan_score=55,
            items_reported=2,
            items_found_reported=1,
            items_returned=0,
            successful_claims=0,
            radar_enabled=True,
            radar_radius_km=2.5,
        ),
    ]
    db.add_all(users)
    db.flush()
    aarav, priya, rohan, ananya, kabir = users

    # Real OpenStreetMap coordinates across IIT Patna, Bihta campus (center: 25.5368, 84.8512)
    items_data = [
        # Pair 1: Strong match — AirPods Pro (Central Library)
        dict(
            user_id=ananya.id,
            report_type="lost",
            title="Apple AirPods Pro (2nd Gen) in Matte Black Case",
            category="Electronics",
            color="Black",
            brand="Apple",
            description="Left my AirPods Pro inside a matte black silicone Spigen case with a tiny orange lanyard loop near the 2nd floor reading room outlet.",
            location_name="Central Library, 2nd Floor Reading Room",
            latitude=25.53615,
            longitude=84.85029,
            event_time=_ago(14),
            status="Lost",
            is_priority=False,
            secret_detail_prompt="What engraving or sticker is inside the charging lid?",
            secret_detail_answer="small Saturn sticker and engraved AN-26",
            contact_hint="Meet at Central Library Front Desk after 5 PM",
        ),
        dict(
            user_id=priya.id,
            report_type="found",
            title="Wireless Earbuds in Black Silicone Case",
            category="Electronics",
            color="Matte Black",
            brand="Apple",
            description="Found AirPods Pro in a dark black protective Spigen case with an orange strap by the window power sockets on floor 2.",
            location_name="Central Library, Quiet Zone",
            latitude=25.53598,
            longitude=84.85055,
            event_time=_ago(11),
            status="Found",
            is_priority=False,
            secret_detail_prompt="What sticker or engraving is inside the lid?",
            secret_detail_answer="saturn sticker AN-26",
            contact_hint="Held safely at Central Library Lost & Found desk",
        ),
        # Pair 2: Strong match — Priority Wallet (Nescafé / Academic area)
        dict(
            user_id=rohan.id,
            report_type="lost",
            title="Brown Leather Bifold Wallet & Student ID",
            category="Wallets",
            color="Brown",
            brand="Fossil",
            description="Lost my tan-brown Fossil leather wallet containing my IIT Patna ID card, metro card, and a folded gym receipt near the Nescafé benches.",
            location_name="Nescafé Courtyard, Academic Area",
            latitude=25.53392,
            longitude=84.85116,
            event_time=_ago(8),
            status="Lost",
            is_priority=True,
            secret_detail_prompt="What are the last 3 digits of the student ID or a unique card inside?",
            secret_detail_answer="742 gym receipt",
            contact_hint="Ping me immediately — urgent ID inside!",
        ),
        dict(
            user_id=aarav.id,
            report_type="found",
            title="Tan Brown Fossil Leather Wallet",
            category="Wallets",
            color="Brown",
            brand="Fossil",
            description="Picked up a brown Fossil bifold wallet under a bench near Nescafé by Block 3. Has a student ID and transit card inside.",
            location_name="Nescafé Seating Area, Near Block 3",
            latitude=25.53412,
            longitude=84.85142,
            event_time=_ago(6),
            status="Found",
            is_priority=True,
            secret_detail_prompt="Share the last 3 digits on the ID card inside.",
            secret_detail_answer="742",
            contact_hint="Handed to security desk near Block 3",
        ),
        # Pair 3: Strong match — Hydro Flask bottle (Gymkhana / Badminton Hall)
        dict(
            user_id=kabir.id,
            report_type="lost",
            title="Sage Green Insulated Water Bottle",
            category="Bottles",
            color="Green",
            brand="Hydro Flask",
            description="32oz sage green Hydro Flask with black straw lid and slight dent on the bottom rim. Left after evening badminton.",
            location_name="Badminton Hall, Gymkhana",
            latitude=25.54031,
            longitude=84.84963,
            event_time=_ago(22),
            status="Lost",
            is_priority=False,
            secret_detail_prompt="Describe the stickers on the bottle.",
            secret_detail_answer="National park mountain sticker",
            contact_hint="C.V. Raman Hostel lobby works best",
        ),
        dict(
            user_id=rohan.id,
            report_type="found",
            title="Green Hydro Flask Metal Bottle",
            category="Bottles",
            color="Olive",
            brand="Hydro Flask",
            description="Found an insulated green Hydro Flask with a black flip lid outside Gymkhana after the 7 PM match. Small dent at base.",
            location_name="Gymkhana Entrance Steps",
            latitude=25.54004,
            longitude=84.84953,
            event_time=_ago(19),
            status="Found",
            is_priority=False,
            secret_detail_prompt="What sticker is near the bottom?",
            secret_detail_answer="mountain national park sticker",
            contact_hint="Stored in Student Activity Centre Sports room",
        ),
        # Additional standalone active reports across real IIT Patna buildings
        dict(
            user_id=priya.id,
            report_type="lost",
            title="Sony WH-1000XM5 Silver Headphones",
            category="Electronics",
            color="Silver",
            brand="Sony",
            description="Silver over-ear noise cancelling headphones in their grey zippered travel case. Left in Tutorial Block row C.",
            location_name="Tutorial Block, Room 105",
            latitude=25.53275,
            longitude=84.85176,
            event_time=_ago(30),
            status="Lost",
            is_priority=True,
            secret_detail_prompt="What accessory is tucked inside the case mesh pocket?",
            secret_detail_answer="airplane adapter and short coiled aux cable",
            contact_hint="Can pick up anywhere on campus",
        ),
        dict(
            user_id=aarav.id,
            report_type="found",
            title="Silver Keychain with Brass Key & Car Fob",
            category="Keys",
            color="Silver",
            brand="Toyota",
            description="Set of 3 keys including a Toyota smart fob and a tiny blue rubber cap on a braided paracord ring.",
            location_name="Kalam Hostel Cycle Stand",
            latitude=25.54115,
            longitude=84.85100,
            event_time=_ago(4),
            status="Found",
            is_priority=True,
            secret_detail_prompt="What color is the keychain tag or cap?",
            secret_detail_answer="blue rubber cap braided paracord",
            contact_hint="Available at Kalam Hostel Security Desk",
        ),
        dict(
            user_id=ananya.id,
            report_type="found",
            title="Graphite Scientific Calculator",
            category="Electronics",
            color="Grey",
            brand="Casio",
            description="Casio fx-991EX ClassWiz calculator found on the lab bench in Block 6.",
            location_name="Block 6, Electronics Lab",
            latitude=25.53382,
            longitude=84.85064,
            event_time=_ago(16),
            status="Found",
            is_priority=False,
            secret_detail_prompt="Are there initials scratched on the sliding cover?",
            secret_detail_answer="SK-24",
            contact_hint="Block 6 lab cabinet drawer B",
        ),
        dict(
            user_id=kabir.id,
            report_type="lost",
            title="Navy Blue Herschel Daypack",
            category="Bags",
            color="Navy",
            brand="Herschel",
            description="Navy canvas backpack with brown faux-leather straps containing a sketchbook and USB-C charger.",
            location_name="Bake O Mocha Outdoor Seating",
            latitude=25.53777,
            longitude=84.85019,
            event_time=_ago(36),
            status="Lost",
            is_priority=False,
            secret_detail_prompt="What is drawn on the first page of the sketchbook?",
            secret_detail_answer="charcoal study of the bell tower",
            contact_hint="Message me on FINDLY anytime",
        ),
        dict(
            user_id=aarav.id,
            report_type="found",
            title="Ray-Ban Tortoiseshell Wayfarer Glasses",
            category="Eyewear",
            color="Brown",
            brand="Ray-Ban",
            description="Prescription sunglasses left on a bench near the Open Air Theatre after evening event.",
            location_name="Open Air Theatre (OAT)",
            latitude=25.53679,
            longitude=84.85066,
            event_time=_ago(9),
            status="Found",
            is_priority=False,
            secret_detail_prompt="What color is the cleaning cloth inside the case?",
            secret_detail_answer="yellow microfiber",
            contact_hint="At Student Activity Centre Reception",
        ),
        dict(
            user_id=priya.id,
            report_type="found",
            title="Passport Folder & Boarding Pass",
            category="Documents",
            color="Blue",
            brand="",
            description="Found a navy document sleeve on the Auditorium staircase. Keeping details private for security.",
            location_name="IIT Patna Auditorium Stairs",
            latitude=25.53551,
            longitude=84.85310,
            event_time=_ago(5),
            status="Found",
            is_priority=True,
            secret_detail_prompt="Enter the full name and destination city on the boarding pass.",
            secret_detail_answer="Bengaluru Indigo",
            contact_hint="Deposited safely with Campus Security Officer",
        ),
        # Recovered showcase item
        dict(
            user_id=aarav.id,
            report_type="found",
            title="Apple MacBook 67W USB-C Charger",
            category="Electronics",
            color="White",
            brand="Apple",
            description="White power brick with braided MagSafe 3 cable found near the Banjara café tables.",
            location_name="Banjara Café, Hostel Zone",
            latitude=25.54031,
            longitude=84.85079,
            event_time=_ago(96),
            status="Recovered",
            is_priority=False,
            secret_detail_prompt="What color tape marks the cable plug?",
            secret_detail_answer="neon green tape",
            contact_hint="Returned to owner!",
        ),
    ]

    created_items: list[Item] = []
    for data in items_data:
        it = Item(**data)
        db.add(it)
        created_items.append(it)
    db.flush()

    # Run Matching Engine across active items to populate matches and Radar alerts
    for it in created_items:
        if it.status != "Recovered":
            matches = run_matching_for_item(db, it)
            if matches:
                dispatch_match_alerts(db, it, matches[:2])

    # Add a realistic pending ownership claim on the AirPods so claim review can be tested
    found_airpods = created_items[1]
    claim = Claim(
        item_id=found_airpods.id,
        claimant_id=ananya.id,
        verification_answer="There is a small Saturn sticker inside the lid and it's engraved AN-26",
        proof_note="I can also show the Bluetooth pairing screen on my phone when we meet.",
        match_hint=similarity_text_score("small saturn sticker AN-26", found_airpods.secret_detail_answer),
        status="pending",
    )
    db.add(claim)
    db.flush()

    create_notification(
        db,
        priya,
        kind="claim_update",
        title=f"New Ownership Claim: {found_airpods.title}",
        message="Ananya Nair answered your hidden verification prompt (auto-check: strong match).",
        item_id=found_airpods.id,
        claim_id=claim.id,
        is_priority=True,
        push_live=False,
    )

    # Seed point ledger history
    ledger_entries = [
        PointLedger(user_id=aarav.id, points=100, reason="Successfully returned: Apple MacBook 67W USB-C Charger", item_id=created_items[-1].id, created_at=_ago(72)),
        PointLedger(user_id=aarav.id, points=45, reason="Reported found item: Tan Brown Fossil Leather Wallet (Priority Bonus)", item_id=created_items[3].id, created_at=_ago(6)),
        PointLedger(user_id=aarav.id, points=45, reason="Reported found item: Silver Keychain with Brass Key & Car Fob (Priority Bonus)", item_id=created_items[7].id, created_at=_ago(4)),
        PointLedger(user_id=aarav.id, points=175, reason="Previous campus returns & community assists", created_at=_ago(240)),
        PointLedger(user_id=priya.id, points=100, reason="Successfully returned: Dell XPS Laptop Sleeve", created_at=_ago(160)),
        PointLedger(user_id=priya.id, points=45, reason="Reported found item: Passport Folder & Boarding Pass (Priority Bonus)", item_id=created_items[11].id, created_at=_ago(5)),
        PointLedger(user_id=priya.id, points=95, reason="Found item reports logged at Central Library", created_at=_ago(200)),
        PointLedger(user_id=rohan.id, points=100, reason="Successfully returned: Hostel Room Master Keys", created_at=_ago(140)),
        PointLedger(user_id=rohan.id, points=25, reason="Reported found item: Green Hydro Flask Metal Bottle", item_id=created_items[5].id, created_at=_ago(19)),
        PointLedger(user_id=ananya.id, points=85, reason="Found item reports & community verification", created_at=_ago(100)),
        PointLedger(user_id=kabir.id, points=55, reason="Found item reports near Student Activity Center", created_at=_ago(120)),
    ]
    db.add_all(ledger_entries)
    db.commit()
