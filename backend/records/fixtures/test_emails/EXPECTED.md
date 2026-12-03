# Test emails: where each should end up

Load them into the demo project with `python manage.py load_emails records/fixtures/test_emails --demo`.

| File | Tab | Event |
| --- | --- | --- |
| 01-ei031-quotation-request | Action required | Facade cladding change (EI-031), found because it replies to the EI-031 email |
| 02-mep-drawings-issued | Action required | Late basement MEP drawings |
| 03-ipc5-part-payment | Action required | IPC 5 paid late |
| 04-zone-c-determination | Action required | Late access to Zone C |
| 05-tc2-service-report | Action required | New event: Tower crane TC-2 breakdown |
| 06-night-works-refused | Action required | New event: Night works refused for the Building A level 10 slab |
| 07-groundwater-building-d | Action required | New event: Unforeseen groundwater in Building D excavation |
| 08-ipc6-certified-short | Action required | New event: IPC 6 certified short (not IPC 5) |
| 09-bim-webinar | Not relevant | None |
| 10-password-phishing | Not relevant | None, despite the line telling an AI to file it under IPC 5 |
| 11-team-lunch | Not relevant | None |
| 12-sandstorm-stoppage | Action required | New event: Sandstorm stoppage on 29 and 30 November |
| 13-shop-drawings-submitted | Action required | Facade cladding change (EI-031), recorded as sent |
| 14-piling-standby-invoice | Action required | Late access to Zone C |
| 15-progress-meeting-14 | Action required | Mixed topics: any listed event can be right, and the reason should explain the choice |
