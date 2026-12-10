# Booking form setup

The form asks for three things: name, day and time. Times that are already booked show crossed out and can't be picked, and the script refuses a second booking for the same slot.

1. Open the "Nixon the Barber bookings" sheet, then Extensions > Apps Script.
2. Replace everything in Code.gs with apps-script/Code.gs from this repo, then Save.
3. Project Settings (gear) > Script properties > Add: `NOTIFY_EMAIL` = the email that should get each booking.
4. Deploy > New deployment > type Web app. Execute as: Me. Who has access: Anyone. Deploy, then allow access.
5. Copy the Web app link (ends in /exec) and put it in `BOOKING_ENDPOINT` near the bottom of index.html.

To free a booked slot, change that row's Status to `Cancelled`.

If the shop's days or hours change, update `OPEN_DAYS`, `FIRST_SLOT` and `LAST_SLOT` in both index.html and Code.gs, and the Hours line on the page.

If you change the script later, use Deploy > Manage deployments > Edit > New version, so the /exec link stays the same.
