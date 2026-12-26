# RentWheels

Dark luxury car rental and fleet management built with React, NestJS, and Supabase. English · PKR · Pakistan time. Includes customer, admin, fleet manager, and driver workspaces.

```sh
npm ci
npm run dev
```

The default is a clearly labeled local demo, with simulated payments and persistent demo data. Select roles in the header. Do not expose demo mode publicly.

```sh
npm test
npm run build
npm run test:e2e
```

Browser tests start isolated test servers and data. Chromium must be installed; system Chromium is detected automatically.

- [Complete setup guide](docs/SETUP_GUIDE.md)
- [Project documentation](docs/PROJECT_DOCUMENTATION.md)
- [Word setup guide](docs/RentWheels_Setup_Guide.docx)
- [Word project document](docs/RentWheels_Project_Documentation.docx)
- [Validation results](docs/VALIDATION.md)

Supabase integration requires your own configured project; see the guide. Payments are simulations and reminders are in-app. No credentials belong in Git.

## Public Vercel demo

Import the repository root using the Other framework preset. The root vercel.json builds the showcase with npm ci and npm run showcase -w apps/web. No Supabase environment variables are required. Visitors can only browse, book and cancel as customers. The demo stores simulated records in session storage for the current tab. Use Reset demo data in the footer to start over. The NestJS API and the private Supabase project are separate from this deployment.
