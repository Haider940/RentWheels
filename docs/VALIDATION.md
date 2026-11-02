# Validation record

Executed in the supplied cloud environment on 1 November 2026.

| Check                                                     | Result                                                                |
| --------------------------------------------------------- | --------------------------------------------------------------------- |
| NestJS TypeScript production compilation                  | Passed                                                                |
| React TypeScript and Vite production build                | Passed                                                                |
| Domain tests                                              | 10 passed, 0 failed, 0 skipped                                        |
| Browser/HTTP acceptance tests                             | 3 passed, 0 failed, 0 skipped                                         |
| Customer -> admin -> driver lifecycle                     | Passed                                                                |
| Maintenance block, completed service and pricing settings | Passed                                                                |
| Concurrent demo booking requests                          | One successful creation, one rejection                                |
| Mobile width 390px                                        | No horizontal overflow                                                |
| Desktop width 1440px                                      | Screenshot captured                                                   |
| Local API health and catalog                              | Successful functional responses                                       |
| Supabase live auth/database                               | Not run: user will configure a project later                          |
| Real payment processing / outbound email                  | Out of implementation scope; payments simulated, notifications in-app |
| 500-vehicle performance target                            | Not benchmarked                                                       |

Browser tests launch isolated servers on ports 3002/5174 and a new temporary file per run. They do not modify the regular demonstration dataset. Screenshots are generated in `docs/desktop-preview.png`, `docs/mobile-preview.png`, and `docs/admin-preview.png`.

The cloud sandbox can suppress child-test details or deny local sockets; verification above used the approved execution route with actual per-test outcomes. The first browser attempt exposed a required condition-note omission in the test input, which was corrected; the second exposed real mobile date-field overflow, which was fixed and rechecked. External image access was denied by network policy, so final imagery is locally bundled and no external image/font host is required.
