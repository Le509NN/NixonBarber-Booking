# Booking form setup

1. Open the "Nixon the Barber bookings" sheet, then Extensions > Apps Script.
2. Replace everything in Code.gs with apps-script/Code.gs from this repo, then Save.
3. Project Settings (gear) > Script properties > Add: `NOTIFY_EMAIL` = Nixon's email.
4. Deploy > New deployment > type Web app. Execute as: Me. Who has access: Anyone. Deploy, then allow access.
5. Copy the Web app link (ends in /exec) and put it in `BOOKING_ENDPOINT` near the bottom of index.html.

If you change the script later, use Deploy > Manage deployments > Edit > New version, so the /exec link stays the same.
