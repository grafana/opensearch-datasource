# Change Log

All notable changes to this project will be documented in this file.

## Unreleased (minor)

- Add a `Serial Difference` pipeline aggregation to the Lucene Metric query editor in [#1265](https://github.com/grafana/opensearch-datasource/pull/1265)
- Add a `Default query mode` setting which controls the Lucene query mode that new queries start in [#1259](https://github.com/grafana/opensearch-datasource/pull/1259)
- Show the `Logs sample` panel in Explore for Lucene Metric queries in [#1253](https://github.com/grafana/opensearch-datasource/pull/1253)
- Add a `Time Zone` setting for the Lucene Metric query editor's date histogram which aligns buckets with midnight in the chosen time zone in [#1254](https://github.com/grafana/opensearch-datasource/pull/1254)
- Highlight search terms in Lucene Logs query results in [#1255](https://github.com/grafana/opensearch-datasource/pull/1255)

## 2.34.9

- Fix chained OpenSearch query variables in dashboard tabs so they use the selected values of other variables in the same tab [#1245](https://github.com/grafana/opensearch-datasource/pull/1245).

## 2.34.8

- Bump `@grafana/aws-sdk` to 0.13.1 in [#1236](https://github.com/grafana/opensearch-datasource/pull/1236)
- Update backend dependencies in [#1231](https://github.com/grafana/opensearch-datasource/pull/1231)
- Update plugin CI workflows to v12.1.1 in [#1226](https://github.com/grafana/opensearch-datasource/pull/1226)
- Update Node.js to 24.22.3 in [#1233](https://github.com/grafana/opensearch-datasource/pull/1233)
- Fix CVEs in fast-uri in [#1239](https://github.com/grafana/opensearch-datasource/pull/1239)
- Update frontend dependencies in [#1225](https://github.com/grafana/opensearch-datasource/pull/1225)

## 2.34.7

- Bump backend dependency
- Restrict resource calls to the paths this data source uses in [#1229](https://github.com/grafana/opensearch-datasource/pull/1229)
- Show the server-minted SigV4 external ID after save in [#1185](https://github.com/grafana/opensearch-datasource/pull/1185)
- Align the backend health check with the frontend health check in [#1213](https://github.com/grafana/opensearch-datasource/pull/1213)
- Fix a connection freeze between Grafana and the plugin under heavy query load by updating google.golang.org/grpc to v1.85.0 ([grpc/grpc-go#9330](https://github.com/grpc/grpc-go/issues/9330)) in [#1207](https://github.com/grafana/opensearch-datasource/pull/1207)
- chore(security): bump glob and zod to fix CVEs in [#1209](https://github.com/grafana/opensearch-datasource/pull/1209) and [#1206](https://github.com/grafana/opensearch-datasource/pull/1206)
- Bump dependencies in [#1203](https://github.com/grafana/opensearch-datasource/pull/1203), [#1227](https://github.com/grafana/opensearch-datasource/pull/1227), [#1223](https://github.com/grafana/opensearch-datasource/pull/1223), [#1217](https://github.com/grafana/opensearch-datasource/pull/1217), and [#1133](https://github.com/grafana/opensearch-datasource/pull/1133)

## 2.34.6

* chore(security): update Go to 1.27.3

## 2.34.5

* chore(security): bump `brace-expansion` to fix CVEs (CVE-2026-102278, CVE-2026-102276)

## 2.34.4

* Bump `@grafana/aws-sdk` to 0.12.1 for SigV4 per-datasource Grafana Assume Role external IDs
* test(e2e): add baseline config, query, annotation and variable suites in https://github.com/grafana/opensearch-datasource/pull/1168
* Chore: Use npm as package manager in https://github.com/grafana/opensearch-datasource/pull/1171
* chore(security): bump dependencies to fix CVEs in https://github.com/grafana/opensearch-datasource/pull/1178

## 2.34.3

* docs: add redirect from old core docs path to plugin docs in https://github.com/grafana/opensearch-datasource/pull/1164
* Updated Go version in https://github.com/grafana/opensearch-datasource/pull/1163

## 2.34.2

* Auto Interval bug including multi-shard in https://github.com/grafana/opensearch-datasource/pull/1160

## 2.34.1

* ci: add stale issue and PR workflow in https://github.com/grafana/opensearch-datasource/pull/1132
* fix(security/low/): update security @babel/core [security] in https://github.com/grafana/opensearch-datasource/pull/1108
* chore(deps): update backend dependencies (major) in https://github.com/grafana/opensearch-datasource/pull/1126
* fix(deps): update grafana monorepo to v13 in https://github.com/grafana/opensearch-datasource/pull/1102
* chore(deps): update dependency sass-loader to v17 in https://github.com/grafana/opensearch-datasource/pull/1100
* ci: use shared reusable stale workflow in https://github.com/grafana/opensearch-datasource/pull/1139
* ci: use shared reusable add-to-project workflow in https://github.com/grafana/opensearch-datasource/pull/1140
* Bump grafana/* dependencies in https://github.com/grafana/opensearch-datasource/pull/1142
* fix(security/medium/): update dependency react-router-dom to v7 [security] in https://github.com/grafana/opensearch-datasource/pull/1143
* chore(deps): bump tar from 7.5.13 to 7.5.20 in https://github.com/grafana/opensearch-datasource/pull/1146
* chore(deps): bump google.golang.org/grpc from 1.79.3 to 1.82.1 in https://github.com/grafana/opensearch-datasource/pull/1144
* chore(deps): bump ws from 8.20.0 to 8.21.1 in https://github.com/grafana/opensearch-datasource/pull/1148
* Revert: react-router-dom v7 bump (#1143), back to 6.30.4 in https://github.com/grafana/opensearch-datasource/pull/1153
* chore(deps): bump websocket-driver from 0.7.4 to 0.7.5 in https://github.com/grafana/opensearch-datasource/pull/1145
* Bump dependencies in https://github.com/grafana/opensearch-datasource/pull/1155
* Fix PPL autocomplete for source, indices, pipe, and field values in https://github.com/grafana/opensearch-datasource/pull/1137
* Fix Logs Volume supplementary queries for PPL log queries in https://github.com/grafana/opensearch-datasource/pull/1136
* Fixed Auto interval bug in https://github.com/grafana/opensearch-datasource/pull/1158

## 2.34.0

- chore(deps): update grafana/shared-workflows/ action to in https://github.com/grafana/opensearch-datasource/pull/1056
- chore(deps): update grafana/plugin-ci-workflows/ci-cd-workflows action to v7.3.1 in https://github.com/grafana/opensearch-datasource/pull/1039
- Docs: Revamp of OpenSearch docs in https://github.com/grafana/opensearch-datasource/pull/1049
- Docs/update contributing traces credentials in https://github.com/grafana/opensearch-datasource/pull/1084
- chore(deps): update actions/setup-node digest to 48b55a0 in https://github.com/grafana/opensearch-datasource/pull/1079
- set enable scripts to false in .yarnrc.yml in https://github.com/grafana/opensearch-datasource/pull/1088
- chore: Disable install scripts in package manager configs in https://github.com/grafana/opensearch-datasource/pull/1090
- Use GATB in GitHub workflows in https://github.com/grafana/opensearch-datasource/pull/1092
- security hardening in https://github.com/grafana/opensearch-datasource/pull/1095
- update get token workflow, pin to correct project id in https://github.com/grafana/opensearch-datasource/pull/1112
- chore: make grafanaDependency prerelease-inclusive in https://github.com/grafana/opensearch-datasource/pull/1116
- chore(deps): update actions/checkout action to v7 in https://github.com/grafana/opensearch-datasource/pull/1118
- Classify query request errors as downstream errors in https://github.com/grafana/opensearch-datasource/pull/1119
- Updating plugin-ci-workflows in https://github.com/grafana/opensearch-datasource/pull/1122
- docs: add signed commits requirement to CONTRIBUTING.md in https://github.com/grafana/opensearch-datasource/pull/1124
- Add add-to-project workflow and remove issue_commands in https://github.com/grafana/opensearch-datasource/pull/1125
- chore: use shared data-sources Renovate base preset in https://github.com/grafana/opensearch-datasource/pull/1128
- Errorsource: update invalid query error to downstream error in https://github.com/grafana/opensearch-datasource/pull/1129
- Added Index Picker to OpenSearch w/ verified commits  in https://github.com/grafana/opensearch-datasource/pull/1130

## v2.33.1

- chore(deps): update actions/create-github-app-token action to v3 in [#1040](https://github.com/grafana/opensearch-datasource/pull/1040)
- chore(deps): lock file maintenance in [#1074](https://github.com/grafana/opensearch-datasource/pull/1074)
- chore(deps): update frontend dependencies in [#1072](https://github.com/grafana/opensearch-datasource/pull/1072)
- fix(deps): update backend dependencies in [#1073](https://github.com/grafana/opensearch-datasource/pull/1073)
- chore(deps): update docker dependencies in [#1071](https://github.com/grafana/opensearch-datasource/pull/1071)
- chore(deps): update dependency cspell to v10 in [#1070](https://github.com/grafana/opensearch-datasource/pull/1070)
- chore(deps): update module go.opentelemetry.io/otel/sdk to v1.43.0 [security] in [#1068](https://github.com/grafana/opensearch-datasource/pull/1068)
- chore(deps): update frontend dependencies in [#1062](https://github.com/grafana/opensearch-datasource/pull/1062)
- chore(deps): lock file maintenance in [#1064](https://github.com/grafana/opensearch-datasource/pull/1064)
- fix(deps): update module github.com/grafana/grafana-plugin-sdk-go to v0.291.0 in [#1063](https://github.com/grafana/opensearch-datasource/pull/1063)
- fix(deps): update dependency lodash to v4.18.1 [security] in [#1061](https://github.com/grafana/opensearch-datasource/pull/1061)
- chore(go): bump toolchain to 1.25.8 to address CVE-2026-25679 in [#1065](https://github.com/grafana/opensearch-datasource/pull/1065)
- Update codeowners in [#1059](https://github.com/grafana/opensearch-datasource/pull/1059)
- chore(deps): update dependency @grafana/plugin-e2e to v3.4.11 in [#1060](https://github.com/grafana/opensearch-datasource/pull/1060)
- chore(deps): lock file maintenance in [#1054](https://github.com/grafana/opensearch-datasource/pull/1054)
- chore(deps): update frontend dependencies in [#1053](https://github.com/grafana/opensearch-datasource/pull/1053)
- chore(deps): update grafana/shared-workflows/ action to in [#1055](https://github.com/grafana/opensearch-datasource/pull/1055)
- chore(deps): update grafana/shared-workflows/ action to in [#1050](https://github.com/grafana/opensearch-datasource/pull/1050)
- chore(deps): update grafana/grafana-enterprise:latest docker digest to 8b65309 in [#1052](https://github.com/grafana/opensearch-datasource/pull/1052)
- chore(deps): update dependency @grafana/plugin-e2e to v3.4.10 in [#1047](https://github.com/grafana/opensearch-datasource/pull/1047)
- chore(deps): lock file maintenance in [#1046](https://github.com/grafana/opensearch-datasource/pull/1046)
- chore(deps): update frontend dependencies in [#1045](https://github.com/grafana/opensearch-datasource/pull/1045)
- chore(deps): update dependency webpack-cli to v7 in [#1044](https://github.com/grafana/opensearch-datasource/pull/1044)
- chore(deps): update dependency copy-webpack-plugin to v14 in [#1043](https://github.com/grafana/opensearch-datasource/pull/1043)
- chore(deps): update module google.golang.org/grpc to v1.79.3 [security] in [#1042](https://github.com/grafana/opensearch-datasource/pull/1042)
- chore(deps): lock file maintenance in [#1029](https://github.com/grafana/opensearch-datasource/pull/1029)
- chore(deps): update dependency @grafana/plugin-e2e to v3.4.8 in [#1041](https://github.com/grafana/opensearch-datasource/pull/1041)
- chore(deps): update frontend dependencies in [#1037](https://github.com/grafana/opensearch-datasource/pull/1037)
- fix(deps): update module github.com/grafana/grafana-plugin-sdk-go to v0.290.1 in [#1038](https://github.com/grafana/opensearch-datasource/pull/1038)
- chore(deps): update docker dependencies in [#1036](https://github.com/grafana/opensearch-datasource/pull/1036)
- chore(deps): update actions/create-github-app-token digest to fee1f7d in [#1035](https://github.com/grafana/opensearch-datasource/pull/1035)

## v2.33.0

- Add support for Grafana Assume Role
- chore(deps): update module golang.org/x/sys to v0.42.0 in [#1027](https://github.com/grafana/opensearch-datasource/pull/1027)
- chore(deps): lock file maintenance in [#1011](https://github.com/grafana/opensearch-datasource/pull/1011)
- Update renovate config to use data-sources base preset in [#1018](https://github.com/grafana/opensearch-datasource/pull/1018)
- chore(deps): update grafana/plugin-ci-workflows/ci-cd-workflows action to v6.1.1 in [#1024](https://github.com/grafana/opensearch-datasource/pull/1024)
- fix(deps): update module github.com/grafana/grafana-aws-sdk to v1.4.3 in [#992](https://github.com/grafana/opensearch-datasource/pull/992)
- chore(deps): update dependency eslint-plugin-jsdoc to v62.7.1 in [#1008](https://github.com/grafana/opensearch-datasource/pull/1008)
- chore(deps): update dependency @types/lodash to v4.17.24 in [#1017](https://github.com/grafana/opensearch-datasource/pull/1017)
- chore(deps): update dependency @eslint/eslintrc to v3.3.4 in [#1016](https://github.com/grafana/opensearch-datasource/pull/1016)
- chore(deps): update dependency glob to v13.0.6 in [#994](https://github.com/grafana/opensearch-datasource/pull/994)
- chore(deps): update actions/setup-node digest to 53b8394 in [#1019](https://github.com/grafana/opensearch-datasource/pull/1019)
- chore(deps): update dependency css-loader to v7.1.4 in [#1007](https://github.com/grafana/opensearch-datasource/pull/1007)
- fix: add missing numeric types in [#997](https://github.com/grafana/opensearch-datasource/pull/997)

## 2.32.6

- chore(deps): update grafana/grafana-enterprise:latest docker digest to 582fc54 in [#1015](https://github.com/grafana/opensearch-datasource/pull/1015)
- fix(deps): update module github.com/grafana/grafana-plugin-sdk-go to v0.290.0 in [#930](https://github.com/grafana/opensearch-datasource/pull/930)
- chore(deps): update module golang.org/x/sys to v0.41.0 in [#1010](https://github.com/grafana/opensearch-datasource/pull/1010)
- chore(deps): update dependency webpack to v5.105.2 in [#998](https://github.com/grafana/opensearch-datasource/pull/998)
- chore(deps): update dependency lefthook to v2.1.1 in [#1001](https://github.com/grafana/opensearch-datasource/pull/1001)
- chore(deps): update dependency @grafana/plugin-e2e to v3.3.2 in [#1006](https://github.com/grafana/opensearch-datasource/pull/1006)
- chore(deps): update dependency @types/prismjs to v1.26.6 in [#1000](https://github.com/grafana/opensearch-datasource/pull/1000)
- chore(deps): update opensearchproject/opensearch:latest docker digest to 919ff4e in [#1005](https://github.com/grafana/opensearch-datasource/pull/1005)
- chore(deps): update opensearchproject/opensearch-dashboards:latest docker digest to 4c556b6 in [#1004](https://github.com/grafana/opensearch-datasource/pull/1004)
- chore(deps): update actions/stale digest to b5d41d4 in [#1003](https://github.com/grafana/opensearch-datasource/pull/1003)
- chore(deps): update dependency @types/node to v24.10.13 in [#982](https://github.com/grafana/opensearch-datasource/pull/982)
- chore(deps): update module go.opentelemetry.io/otel/sdk to v1.40.0 [security] in [#1002](https://github.com/grafana/opensearch-datasource/pull/1002)

## 2.32.5

- chore(deps): update actions/checkout digest to de0fac2 in [#976](https://github.com/grafana/opensearch-datasource/pull/976)
- fix(deps): update dependency lodash to v4.17.23 [security] in [#959](https://github.com/grafana/opensearch-datasource/pull/959)
- chore: support React 19 readiness in [#973](https://github.com/grafana/opensearch-datasource/pull/973)

## 2.32.4

- chore(deps): update dependency go to v1.25.6 in [#942](https://github.com/grafana/opensearch-datasource/pull/942)
- chore(deps): update grafana/plugin-ci-workflows/ci-cd-workflows action to v6.1.0 in [#960](https://github.com/grafana/opensearch-datasource/pull/960)
- chore(deps): update dependency @types/node to v24.10.9 in [#957](https://github.com/grafana/opensearch-datasource/pull/957)
- Update go version in the build tooling in [#962](https://github.com/grafana/opensearch-datasource/pull/962)
- chore(deps): update typescript-eslint monorepo to v8.53.0 in [#958](https://github.com/grafana/opensearch-datasource/pull/958)
- chore(deps): update dependency prettier to v3.8.0 in [#955](https://github.com/grafana/opensearch-datasource/pull/955)
- chore(deps): update dependency swc-loader to v0.2.7 in [#953](https://github.com/grafana/opensearch-datasource/pull/953)
- chore(deps): update dependency eslint-plugin-prettier to v5.5.5 in [#952](https://github.com/grafana/opensearch-datasource/pull/952)
- chore(deps): update dependency @grafana/plugin-e2e to v3.1.4 in [#956](https://github.com/grafana/opensearch-datasource/pull/956)
- chore(deps): update actions/checkout action to v6 in [#931](https://github.com/grafana/opensearch-datasource/pull/931)
- chore(deps): update node.js to v24 in [#939](https://github.com/grafana/opensearch-datasource/pull/939)

## 2.32.3

- fix(deps): bump go toolchain to resolve CVE-2025-61729 in [#938](https://github.com/grafana/opensearch-datasource/pull/938)

## 2.32.2

- docs: Update CONTRIBUTING to make it easier to start your own env in [#886](https://github.com/grafana/opensearch-datasource/pull/886)
- Fix: allow {index}/\_mapping paths for backwards compatibility in [#887](https://github.com/grafana/opensearch-datasource/pull/887)
- Bump github.com/grafana/grafana-aws-sdk from 1.3.1 to 1.4.0 in [#881](https://github.com/grafana/opensearch-datasource/pull/881)

## 2.32.1

- Bump github.com/grafana/grafana-plugin-sdk-go from 0.282.0 to 0.283.0 in [#880](https://github.com/grafana/opensearch-datasource/pull/880)
- Bump github.com/grafana/grafana-plugin-sdk-go from 0.281.0 to 0.282.0 in [#876](https://github.com/grafana/opensearch-datasource/pull/876)
- Bump @typescript-eslint/eslint-plugin from 8.46.2 to 8.46.4 in the npm-patch-dev-dependencies group in [#869](https://github.com/grafana/opensearch-datasource/pull/869)
- Bump @typescript-eslint/eslint-plugin from 8.38.0 to 8.46.2 in [#866](https://github.com/grafana/opensearch-datasource/pull/866)
- Bump sass from 1.93.2 to 1.93.3 in the npm-patch-dev-dependencies group in [#865](https://github.com/grafana/opensearch-datasource/pull/865)
- Bump sass from 1.89.2 to 1.93.2 in [#863](https://github.com/grafana/opensearch-datasource/pull/863)
- Bump @playwright/test from 1.54.2 to 1.56.1 in [#861](https://github.com/grafana/opensearch-datasource/pull/861)
- Bump typescript from 5.8.3 to 5.9.3 in [#859](https://github.com/grafana/opensearch-datasource/pull/859)

## 2.32.0

- Support cross-cluster field fetching in [#852](https://github.com/grafana/opensearch-datasource/pull/852)
- Publish to every environment on Cloud and Add On-Prem promotion in [#844](https://github.com/grafana/opensearch-datasource/pull/844)

- chore(deps): pin dependencies in [#829](https://github.com/grafana/opensearch-datasource/pull/829)
- chore(deps): pin dependency @types/react to v18.3.12 in [#830](https://github.com/grafana/opensearch-datasource/pull/830)
- Dependencies: Update grafana/create plugin in [#851](https://github.com/grafana/opensearch-datasource/pull/851)
- Bump webpack from 5.101.3 to 5.102.1 in [#849](https://github.com/grafana/opensearch-datasource/pull/849)
- Bump @types/node from 22.18.12 to 22.18.13 in the npm-patch-dev-dependencies group in [#848](https://github.com/grafana/opensearch-datasource/pull/848)
- Bump @grafana/aws-sdk from 0.7.1 to 0.8.2 in [#847](https://github.com/grafana/opensearch-datasource/pull/847)
- Bump semver from 7.7.2 to 7.7.3 in [#842](https://github.com/grafana/opensearch-datasource/pull/842)
- Bump lefthook from 1.12.2 to 1.13.6 in [#843](https://github.com/grafana/opensearch-datasource/pull/843)
- Bump the npm-patch-dev-dependencies group with 5 updates in [#840](https://github.com/grafana/opensearch-datasource/pull/840)
- Bump @types/node from 22.17.2 to 22.18.11 in [#841](https://github.com/grafana/opensearch-datasource/pull/841)
- Bump eslint-plugin-jsdoc from 51.4.1 to 60.5.0 in [#839](https://github.com/grafana/opensearch-datasource/pull/839)
- Bump @grafana/plugin-ui from 0.10.9 to 0.11.1 in [#821](https://github.com/grafana/opensearch-datasource/pull/821)
- Bump actions/setup-node from 5 to 6 in [#823](https://github.com/grafana/opensearch-datasource/pull/823)
- Bump actions/checkout from 4 to 5 in [#758](https://github.com/grafana/opensearch-datasource/pull/758)
- Bump github.com/grafana/grafana-aws-sdk from 1.3.0 to 1.3.1 in [#836](https://github.com/grafana/opensearch-datasource/pull/836)

## 2.31.1

- Lucene logs: Include logs in exception for bucketAggs in [#824](https://github.com/grafana/opensearch-datasource/pull/824)
- Add title to data links in [#780](https://github.com/grafana/opensearch-datasource/pull/780)
- Update gitignore for yarn files in [#810](https://github.com/grafana/opensearch-datasource/pull/810)
- Upgrade yarn to v4.10.3 in [#801](https://github.com/grafana/opensearch-datasource/pull/801)
- Chore: Move docs to docs/sources to enable publishing to website in [#803](https://github.com/grafana/opensearch-datasource/pull/803)
- Update workflows and templates in [#798](https://github.com/grafana/opensearch-datasource/pull/798)
- Update dependabot groups in [#797](https://github.com/grafana/opensearch-datasource/pull/797)
- Bump github.com/grafana/grafana-plugin-sdk-go from 0.280.0 to 0.281.0 in [#825](https://github.com/grafana/opensearch-datasource/pull/825)
- Bump @typescript-eslint/parser from 8.40.0 to 8.44.1 in [#811](https://github.com/grafana/opensearch-datasource/pull/811)
- Bump the npm-patch-dev-dependencies group with 3 updates in [#808](https://github.com/grafana/opensearch-datasource/pull/808)
- Bump @testing-library/jest-dom from 6.6.4 to 6.8.0 in [#799](https://github.com/grafana/opensearch-datasource/pull/799)
- Bump github.com/grafana/grafana-aws-sdk from 1.2.0 to 1.3.0 in [#806](https://github.com/grafana/opensearch-datasource/pull/806)
- Bump github.com/grafana/grafana-plugin-sdk-go from 0.279.0 to 0.280.0 in [#804](https://github.com/grafana/opensearch-datasource/pull/804)
- Bump actions/stale from 9 to 10 in [#785](https://github.com/grafana/opensearch-datasource/pull/785)
- Bump actions/setup-node from 4 to 5 in [#786](https://github.com/grafana/opensearch-datasource/pull/786)
- Bump webpack from 5.100.2 to 5.101.3 in [#796](https://github.com/grafana/opensearch-datasource/pull/796)
- Bump @eslint/js from 9.32.0 to 9.34.0 in [#795](https://github.com/grafana/opensearch-datasource/pull/795)
- Bump jest-environment-jsdom from 30.0.5 to 30.1.2 in [#792](https://github.com/grafana/opensearch-datasource/pull/792)

## 2.31.0

- PPL Language Support part 2 in [#772](https://github.com/grafana/opensearch-datasource/pull/772)
- Docs: Add pdc section in [#783](https://github.com/grafana/opensearch-datasource/pull/783)
- CD: Publish github release as not draft in [#793](https://github.com/grafana/opensearch-datasource/pull/793)
- Dependency updates:
  - Bump @types/semver from 7.7.0 to 7.7.1 in [#790](https://github.com/grafana/opensearch-datasource/pull/790)
  - Bump @grafana/plugin-e2e from 2.1.8 to 2.1.12 in [#789](https://github.com/grafana/opensearch-datasource/pull/789)
  - update ci go version to match go.mod in [#787](https://github.com/grafana/opensearch-datasource/pull/787)

## 2.30.0

- PPL Query Editor: Add modal with sample queries in [#755](https://github.com/grafana/opensearch-datasource/pull/755)
- Dependency updates:
  - Bump @babel/core from 7.28.0 to 7.28.3 in [#774](https://github.com/grafana/opensearch-datasource/pull/774)
  - Bump github.com/grafana/grafana-aws-sdk from 1.1.1 to 1.2.0 in [#776](https://github.com/grafana/opensearch-datasource/pull/776)
  - Bump @types/node from 22.17.1 to 22.17.2 in [#766](https://github.com/grafana/opensearch-datasource/pull/766)
  - Bump @typescript-eslint/parser from 8.39.1 to 8.40.0 in [#773](https://github.com/grafana/opensearch-datasource/pull/773)
  - Bump github.com/grafana/grafana-aws-sdk from 1.1.0 to 1.1.1 in [#761](https://github.com/grafana/opensearch-datasource/pull/761)
  - Bump github.com/grafana/grafana-plugin-sdk-go from 0.278.0 to 0.279.0 in [#771](https://github.com/grafana/opensearch-datasource/pull/770)
  - Bump github.com/stretchr/testify from 1.10.0 to 1.11.0 in [#770](https://github.com/grafana/opensearch-datasource/pull/770)
  - Bump copy-webpack-plugin from 13.0.0 to 13.0.1 in [#765](https://github.com/grafana/opensearch-datasource/pull/765)
  - Bump @typescript-eslint/parser from 8.38.0 to 8.39.0 in [#764](https://github.com/grafana/opensearch-datasource/pull/764)
  - Bump eslint-plugin-prettier from 5.5.1 to 5.5.4 in [#760](https://github.com/grafana/opensearch-datasource/pull/760)
  - Bump @types/node from 22.16.5 to 22.17.1 in [#763](https://github.com/grafana/opensearch-datasource/pull/763)
  - Bump @typescript-eslint/eslint-plugin from 8.37.0 to 8.38.0 in [#756](https://github.com/grafana/opensearch-datasource/pull/756)
  - Bump @playwright/test from 1.52.0 to 1.54.2 in [#757](https://github.com/grafana/opensearch-datasource/pull/757)
  - Bump @grafana/plugin-ui from 0.10.7 to 0.10.9 in [#753](https://github.com/grafana/opensearch-datasource/pull/75)
  - Bump eslint-webpack-plugin from 5.0.1 to 5.0.2 in [#752](https://github.com/grafana/opensearch-datasource/pull/752)
  - Bump jest from 30.0.3 to 30.0.5 in [#751](https://github.com/grafana/opensearch-datasource/pull/751)
  - Bump @testing-library/dom from 10.4.0 to 10.4.1 in [#750](https://github.com/grafana/opensearch-datasource/pull/750)

## 2.29.1

- Check status code before decoding results in [#734](https://github.com/grafana/opensearch-datasource/pull/734)
- Tweak dependabot schedule in [#735](https://github.com/grafana/opensearch-datasource/pull/735)
- Fix dependabot ignore location for npm dependencies in [#736](https://github.com/grafana/opensearch-datasource/pull/736)
- Dependency updates
  - Bump jest and @types/jest in [#729](https://github.com/grafana/opensearch-datasource/pull/729)
  - Bump @swc/core from 1.13.0 to 1.13.2 in [#730](https://github.com/grafana/opensearch-datasource/pull/730)
  - Bump @swc/core from 1.13.2 to 1.13.3 in [#742](https://github.com/grafana/opensearch-datasource/pull/742)
  - Bump @grafana/plugin-e2e from 2.1.6 to 2.1.7 in [#714](https://github.com/grafana/opensearch-datasource/pull/714)
  - Bump github.com/grafana/grafana-aws-sdk from 1.0.6 to 1.1.0 in [#740](https://github.com/grafana/opensearch-datasource/pull/740)
  - Bump jest-environment-jsdom from 30.0.4 to 30.0.5 iin [#744](https://github.com/grafana/opensearch-datasource/pull/744)
  - Bump @testing-library/jest-dom from 6.6.3 to 6.6.4 in [#743](https://github.com/grafana/opensearch-datasource/pull/743)

## 2.29.0

- Feature: PPL language support in [#731](https://github.com/grafana/opensearch-datasource/pull/731)

## 2.28.1

- Use csv format instead of pipe to interpolate variables in ppl queries in [#721](https://github.com/grafana/opensearch-datasource/pull/721)
- Dependency updates
  - Bump @swc/core from 1.11.24 to 1.13.0 in [#706](https://github.com/grafana/opensearch-datasource/pull/706)
  - Bump eslint-plugin-prettier from 5.4.0 to 5.5.1 in [#709](https://github.com/grafana/opensearch-datasource/pull/709)
  - Bump eslint-config-prettier from 10.1.5 to 10.1.8 in [#713](https://github.com/grafana/opensearch-datasource/pull/713)
  - Bump @babel/core from 7.27.1 to 7.28.0 in [#708](https://github.com/grafana/opensearch-datasource/pull/708)
  - Bump @typescript-eslint/eslint-plugin from 8.32.1 to 8.37.0 in [#710](https://github.com/grafana/opensearch-datasource/pull/710)
  - Bump eslint-plugin-jsdoc from 50.6.14 to 51.4.1 in [#707](https://github.com/grafana/opensearch-datasource/pull/707)
  - Bump @types/node from 22.16.4 to 22.16.5 in [#715](https://github.com/grafana/opensearch-datasource/pull/715)
  - Bump github.com/grafana/grafana-aws-sdk from 1.0.5 to 1.0.6 in [#726](https://github.com/grafana/opensearch-datasource/pull/726)

## 2.28.0

- Fix: process percentile metric queries to display values on the frontend in [#693](https://github.com/grafana/opensearch-datasource/pull/693)
- Dependencies: Add @reduxjs/toolkit to ignore list in [#694](https://github.com/grafana/opensearch-datasource/pull/694)
- Add support for auto-merging dependabot updates in [#667](https://github.com/grafana/opensearch-datasource/pull/667)
- Update policies needed for OpenSearch Serverless in [#678](https://github.com/grafana/opensearch-datasource/pull/678)
- Remove pr_commands in [#677](https://github.com/grafana/opensearch-datasource/pull/677)
- Chore: Update CONTRIBUTING.md with release instructions by @idastambuk in [#666](https://github.com/grafana/opensearch-datasource/pull/666)
- Update for new sigv4 middleware by @njvrzm in [#675](https://github.com/grafana/opensearch-datasource/pull/675)
- Dependency updates
  - Bump webpack from 5.99.8 to 5.100.2 in [#702](https://github.com/grafana/opensearch-datasource/pull/702)
  - Bump @typescript-eslint/parser from 8.32.1 to 8.37.0 in [#704](https://github.com/grafana/opensearch-datasource/pull/704)
  - Bump @grafana/plugin-e2e from 2.0.2 to 2.1.6 in [#701](https://github.com/grafana/opensearch-datasource/pull/701)
  - Bump jest-environment-jsdom from 30.0.0 to 30.0.4 in [#700](https://github.com/grafana/opensearch-datasource/pull/700)
  - Bump @grafana/eslint-config from 8.0.0 to 8.1.0 in [#703](https://github.com/grafana/opensearch-datasource/pull/703)
  - Bump @types/node from 22.15.17 to 22.16.4 in [#698](https://github.com/grafana/opensearch-datasource/pull/698)
  - Bump lefthook from 1.11.12 to 1.12.2 in [#699](https://github.com/grafana/opensearch-datasource/pull/699)
  - Bump sass from 1.88.0 to 1.89.2 in [#697](https://github.com/grafana/opensearch-datasource/pull/697)
  - Bump @swc/jest from 0.2.38 to 0.2.39 in [#696](https://github.com/grafana/opensearch-datasource/pull/696)
  - Bump @types/lodash from 4.17.16 to 4.17.20 in [#695](https://github.com/grafana/opensearch-datasource/pull/695)
  - Bump jest-environment-jsdom from 29.7.0 to 30.0.0 in [#690](https://github.com/grafana/opensearch-datasource/pull/690)
  - Bump cspell from 9.0.1 to 9.1.2 in [#689](https://github.com/grafana/opensearch-datasource/pull/689)
  - Bump eslint from 9.26.0 to 9.30.0 in [#692](https://github.com/grafana/opensearch-datasource/pull/692)
  - Bump @grafana/aws-sdk from 0.7.0 to 0.7.1 in [#691](https://github.com/grafana/opensearch-datasource/pull/691)
  - Bump glob from 11.0.2 to 11.0.3 in [#688](https://github.com/grafana/opensearch-datasource/pull/688)
  - Bump prettier from 3.5.3 to 3.6.2 in [#687](https://github.com/grafana/opensearch-datasource/pull/687)
  - Bump @stylistic/eslint-plugin-ts from 4.2.0 to 4.4.1 in [#686](https://github.com/grafana/opensearch-datasource/pull/686)
  - Bump @eslint/js from 9.26.0 to 9.29.0 in [#685](https://github.com/grafana/opensearch-datasource/pull/685)
  - Bump the grafana-dependencies group with 4 updates in [#682](https://github.com/grafana/opensearch-datasource/pull/682)
  - Bump github.com/grafana/grafana-aws-sdk from 1.0.2 to 1.0.5 in [#680](https://github.com/grafana/opensearch-datasource/pull/680)
  - Bump github.com/grafana/grafana-plugin-sdk-go from 0.277.1 to 0.278.0 in [#681](https://github.com/grafana/opensearch-datasource/pull/681)

## 2.27.0

- Add execution hint support to terms aggregation by @enawar-knowunity in [#639](https://github.com/grafana/opensearch-datasource/pull/639)
- Chore: migrate to github actions for publishing in [#652](https://github.com/grafana/opensearch-datasource/pull/652)

## 2.26.1

- Bugfix: Add support for Elasticsearch 6.8 by handling hits.total as number by @ranyhb in [#643](https://github.com/grafana/opensearch-datasource/pull/643)
- Bump the all-node-dependencies group across 1 directory with 11 updates in [#644](https://github.com/grafana/opensearch-datasource/pull/644)
- Bump github.com/grafana/grafana-plugin-sdk-go from 0.277.0 to 0.277.1 in the all-go-dependencies group in [#637](https://github.com/grafana/opensearch-datasource/pull/637)

## 2.26.0

- Logs: Add total hits to metadata in [#630](https://github.com/grafana/opensearch-datasource/pull/630)
- Bugfix: Support ordering by percentiles and extended stats in [#627](https://github.com/grafana/opensearch-datasource/pull/627)
- Chore:Update instructions for local development with Docker in [#629](https://github.com/grafana/opensearch-datasource/pull/629)

- Dependencies: Bump the all-go-dependencies group across 1 directory with 2 updates in [#605](https://github.com/grafana/opensearch-datasource/pull/605)
- Dependencies: Bump golang.org/x/net from 0.36.0 to 0.38.0 in the go_modules group in [#608](https://github.com/grafana/opensearch-datasource/pull/608)
- Dependencies: Bump the all-node-dependencies group across 1 directory with 32 updates in [#624](https://github.com/grafana/opensearch-datasource/pull/624)

## 2.25.0

- Chore: Cleanup Github actions files and add zizmor config in [#622](https://github.com/grafana/opensearch-datasource/pull/622)
- Use vault to generate token and use get-vault-secrets@main in [#625](https://github.com/grafana/opensearch-datasource/pull/625) and [#626](https://github.com/grafana/opensearch-datasource/pull/626)
- Run query on shift+enter in [#616](https://github.com/grafana/opensearch-datasource/pull/616)
- Allow PPL to be enabled on OpenSearch Serverless in [#611](https://github.com/grafana/opensearch-datasource/pull/611)
- Update min version of Grafana in plugin.json in [#609](https://github.com/grafana/opensearch-datasource/pull/609)

## 2.24.0

- Query Editor: UI improvements and Lucene query type selection improvements in [#583](https://github.com/grafana/opensearch-datasource/pull/583)
- Refactor OpenSearchDatasource error handling to use Promise.reject for error cases and update tests accordingly in [#597](https://github.com/grafana/opensearch-datasource/pull/597)
- Add sample dashboards in [#585](https://github.com/grafana/opensearch-datasource/pull/585)
- Bugfix: Fix placeholder text for query string not updating in [#591](https://github.com/grafana/opensearch-datasource/pull/591)
- Fix size option for trace query in [#589](https://github.com/grafana/opensearch-datasource/pull/589)
- Bump golang.org/x/net from 0.34.0 to 0.36.0 in the go_modules group in [#590](https://github.com/grafana/opensearch-datasource/pull/590)
- Bump prismjs from 1.29.0 to 1.30.0 in the npm_and_yarn group in [#588](https://github.com/grafana/opensearch-datasource/pull/588)
- Bump the all-go-dependencies group across 1 directory with 3 updates in [#579](https://github.com/grafana/opensearch-datasource/pull/579)
- Bump @babel/runtime from 7.26.7 to 7.26.10 in the npm_and_yarn group in [#593](https://github.com/grafana/opensearch-datasource/pull/593)
- Bump the all-node-dependencies group across 1 directory with 30 updates in [#594](https://github.com/grafana/opensearch-datasource/pull/594)

## 2.23.2

- Chore: add label to external contributions in [#567](https://github.com/grafana/opensearch-datasource/pull/566)
- Bump github.com/grafana/grafana-plugin-sdk-go to 0.266.0 in the all-go-dependencies group in [#573](https://github.com/grafana/opensearch-datasource/pull/573)
- Forward PPL response errors in [#581](https://github.com/grafana/opensearch-datasource/pull/581)

## 2.23.1

- Fix logs display when \_source is log message field in [565](https://github.com/grafana/opensearch-datasource/pull/565)

## 2.23.0

- Remove openSearchBackendFlowEnabled toggle in [#545](https://github.com/grafana/opensearch-datasource/pull/545)
- Make Traces size settable in [#550](https://github.com/grafana/opensearch-datasource/pull/550)
- Bump the all-node-dependencies group across 1 directory with 16 updates in [#560](https://github.com/grafana/opensearch-datasource/pull/560)

## 2.22.4

- Fix: cast trim edges setting from a string to int in [#558](https://github.com/grafana/opensearch-datasource/pull/558)
- Fix: adhoc filters with number fields in [#554](https://github.com/grafana/opensearch-datasource/pull/554)
- Terms aggregation: Change min doc count to 1 in [#556](https://github.com/grafana/opensearch-datasource/pull/556)
- Fix: interval parsing in [#553](https://github.com/grafana/opensearch-datasource/pull/553)
- Bump the all-go-dependencies group with 2 updates in [#548](https://github.com/grafana/opensearch-datasource/pull/548)
- Fix: prevent hidden queries from being used as supplementary queries in [#551](https://github.com/grafana/opensearch-datasource/pull/551)
- Update provisioning to work with docker in [#546](https://github.com/grafana/opensearch-datasource/pull/546)

## 2.22.3

- Bump github.com/grafana/grafana-plugin-sdk-go from 0.261.0 to 0.262.0 in the all-go-dependencies group in [#542](https://github.com/grafana/opensearch-datasource/pull/542)
- Bump the all-node-dependencies group across 1 directory with 35 updates in [#540](https://github.com/grafana/opensearch-datasource/pull/540)
- Bump github.com/grafana/grafana-plugin-sdk-go from 0.260.3 to 0.261.0 in the all-go-dependencies group in [#537](https://github.com/grafana/opensearch-datasource/pull/537)
- Bump the all-go-dependencies group across 1 directory with 3 updates in [#527](https://github.com/grafana/opensearch-datasource/pull/527)
- Bump the npm_and_yarn group with 2 updates in [#533](https://github.com/grafana/opensearch-datasource/pull/533)
- Bump golang.org/x/crypto from 0.28.0 to 0.31.0 in the go_modules group in [#524](https://github.com/grafana/opensearch-datasource/pull/524)
- Bump @eslint/plugin-kit from 0.2.1 to 0.2.3 in the npm_and_yarn group in [#504](https://github.com/grafana/opensearch-datasource/pull/504)
- Add e2e smoke tests in [#526](https://github.com/grafana/opensearch-datasource/pull/526)

## 2.22.2

- fix: parse geohash precision as string instead of int in [#523](https://github.com/grafana/opensearch-datasource/pull/523)

## 2.22.1

- Add error source, remove some impossible errors in [#514](https://github.com/grafana/opensearch-datasource/pull/514)

## 2.22.0

- Bump grafana-plugin-sdk-go to 0.259.4
- Add support for logs volumes in [#483](https://github.com/grafana/opensearch-datasource/pull/483)
- Opensearch: Replace error source http client with a new error source methods in [#505](https://github.com/grafana/opensearch-datasource/pull/505)

## 2.21.5

- Fix: Pass context in Query Data requests in [#507](https://github.com/grafana/opensearch-datasource/pull/507)

## 2.21.4

- Fix: Revert to using resource handler for health check in [#503](https://github.com/grafana/opensearch-datasource/pull/503)

## 2.21.3

- Upgrade grafana-plugin-sdk-go (deps): Bump github.com/grafana/grafana-plugin-sdk-go from 0.258.0 to 0.259.2

## 2.21.2

- Fix: backend health check should accept empty index [#495](https://github.com/grafana/opensearch-datasource/pull/495)

## 2.21.1

- Fix: build each query response separately [#489](https://github.com/grafana/opensearch-datasource/pull/489)
- Bump the all-node-dependencies group across 1 directory with 4 updates [#482](https://github.com/grafana/opensearch-datasource/pull/482)
- Bump the all-github-action-dependencies group with 4 updates [#479](https://github.com/grafana/opensearch-datasource/pull/479)

## 2.21.0

- Migrate Health check to run through the backend [#485](https://github.com/grafana/opensearch-datasource/pull/485)
- Add PDC support [#437](https://github.com/grafana/opensearch-datasource/pull/437)

## 2.20.0

- Chore: update dependencies [#476](https://github.com/grafana/opensearch-datasource/pull/476)
- Migrate Annotation Queries to run through the backend [#477](https://github.com/grafana/opensearch-datasource/pull/477)
- Upgrade grafana-plugin-sdk-go (deps): Bump github.com/grafana/grafana-plugin-sdk-go from 0.252.0 to 0.256.0 [#475](https://github.com/grafana/opensearch-datasource/pull/475)
- Docs: Improve provisioning example in README.md [#444](https://github.com/grafana/opensearch-datasource/pull/444)
- Upgrade grafana-plugin-sdk-go (deps): Bump github.com/grafana/grafana-plugin-sdk-go from 0.250.2 to 0.252.0 [#474](https://github.com/grafana/opensearch-datasource/pull/474)
- Migrate getting fields to run through the backend [#473](https://github.com/grafana/opensearch-datasource/pull/473)
- Migrate getTerms to run through the backend [#471](https://github.com/grafana/opensearch-datasource/pull/471)

## 2.19.1

- Chore: Update plugin.json keywords in [#469](https://github.com/grafana/opensearch-datasource/pull/469)
- Fix: handle empty trace group and last updated values in [#445](https://github.com/grafana/opensearch-datasource/pull/445)
- Dependabot updates in [#463](https://github.com/grafana/opensearch-datasource/pull/463)
  - Bump dompurify from 2.4.7 to 2.5.6
  - Bump path-to-regexp from 1.8.0 to 1.9.0
  - Bump braces from 3.0.2 to 3.0.3
- Chore: Add Combine PRs workflow to the correct directory in [#462](https://github.com/grafana/opensearch-datasource/pull/462)
- Chore: Add Combine PRs action in [#461](https://github.com/grafana/opensearch-datasource/pull/461)

## 2.19.0

- Reroute service map trace queries to the backend in [#459](https://github.com/grafana/opensearch-datasource/pull/459)
- Use resource handler to get version in [#452](https://github.com/grafana/opensearch-datasource/pull/452)
- Bump grafana-aws-sdk to 0.31.2 in [#456](https://github.com/grafana/opensearch-datasource/pull/456)
- Bump grafana-plugin-sdk-go to 0.250.2 in [#456](https://github.com/grafana/opensearch-datasource/pull/456)

## 2.18.0

- Add errorsource to errors in [#449](https://github.com/grafana/opensearch-datasource/pull/449)
- Trace View: Add name and attributes into event object in [#448](https://github.com/grafana/opensearch-datasource/pull/448)

## 2.17.4

- Bugfix: Update aws/aws-sdk-go to support Pod Identity credentials in [#447](https://github.com/grafana/opensearch-datasource/pull/447)
- Bump webpack from 5.89.0 to 5.94.0 in [#446](https://github.com/grafana/opensearch-datasource/pull/446)

## 2.17.3

- Bump fast-loops from 1.1.3 to 1.1.4 in [#438](https://github.com/grafana/opensearch-datasource/pull/438)
- Bump ws from 8.15.1 to 8.18.0 in [#439](https://github.com/grafana/opensearch-datasource/pull/439)
- Bump micromatch from 4.0.5 to 4.0.8 in [#441](https://github.com/grafana/opensearch-datasource/pull/441)
- Chore: Rename datasource file [#430](https://github.com/grafana/opensearch-datasource/pull/430)
- Chore: Add pre-commit hook in [#429](https://github.com/grafana/opensearch-datasource/pull/429)

## 2.17.2

- Fix serviceMap when source node doesn't have stats in [#428](https://github.com/grafana/opensearch-datasource/pull/428)

## 2.17.1

- Use tagline to detect OpenSearch in compatibility mode in [#419](https://github.com/grafana/opensearch-datasource/pull/419)
- Fix: use older timestamp format for older elasticsearch in [#415](https://github.com/grafana/opensearch-datasource/pull/415)

## 2.17.0

- Clear version error when serverless toggled in [#411](https://github.com/grafana/opensearch-datasource/pull/411)
- chore: refactor interval calculation in [#412](https://github.com/grafana/opensearch-datasource/pull/412)

## 2.16.1

- Send all queries to backend if feature toggle is enabled in [#409](https://github.com/grafana/opensearch-datasource/pull/409)

## 2.16.0

- Bugfix: Pass docvalue_fields for elasticsearch in the backend flow in [#404](https://github.com/grafana/opensearch-datasource/pull/404)
- Use application/x-ndjson content type for multisearch requests in [#403](https://github.com/grafana/opensearch-datasource/pull/403)
- Refactor ad hoc variable processing in [#399](https://github.com/grafana/opensearch-datasource/pull/399)

## 2.15.4

- Chore: Improve error message by handling `caused_by.reason` error messages in [#401](https://github.com/grafana/opensearch-datasource/pull/401)

## 2.15.3

- Fix: Add fields to frame if it does not already exist when grouping by multiple terms in [#392](https://github.com/grafana/opensearch-datasource/pull/392)

## 2.15.2

- security: bump grafana-plugin-sdk-go to address CVEs by @njvrzm in https://github.com/grafana/opensearch-datasource/pull/395

## 2.15.1

- Revert Lucene and PPL migration to backend [#8b1e396](https://github.com/grafana/opensearch-datasource/commit/8b1e3960c5b3643ddd6db569acfe8e6ed153b0b8)

## 2.15.0

- Trace analytics: Implement Service Map feature for traces in [#366](https://github.com/grafana/opensearch-datasource/pull/366), [#362](https://github.com/grafana/opensearch-datasource/pull/362), [#358](https://github.com/grafana/opensearch-datasource/pull/358)
- Backend Migration: Run all Lucene queries and PPL logs and table queries on the backend in [#375](https://github.com/grafana/opensearch-datasource/pull/375)
- Backend Migration: migrate ppl timeseries to backend in [#367](https://github.com/grafana/opensearch-datasource/pull/367)
- Traces: Direct all trace queries to the BE in [#355](https://github.com/grafana/opensearch-datasource/pull/355)
- Fix flaky tests in [#369](https://github.com/grafana/opensearch-datasource/pull/369)

## 2.14.7

- Fix: data links not working in explore for Trace List queries [#353](https://github.com/grafana/opensearch-datasource/pull/353)
- Chore: add temporary node graph toggle [#350](https://github.com/grafana/opensearch-datasource/pull/350)
- Chore: update keywords in plugin.json [#347](https://github.com/grafana/opensearch-datasource/pull/347)

## 2.14.6

- Annotation Editor: Fix query editor to support new react annotation handling in [#342](https://github.com/grafana/opensearch-datasource/pull/342)

## 2.14.5

- Bugfix: Forward http headers to enable OAuth for backend queries in [#345](https://github.com/grafana/opensearch-datasource/pull/345)
- Allow to use script in query variable by @loru88 in [#344](https://github.com/grafana/opensearch-datasource/pull/344)
- Chore: run go mod tidy #338 [#338](https://github.com/grafana/opensearch-datasource/pull/338)
- Chore: adds basic description and link to github by @sympatheticmoose in [#337](https://github.com/grafana/opensearch-datasource/pull/337)

## 2.14.4

- Fix: Move "Build a release" in CONTRIBUTING.md out of TLS section in [#324](https://github.com/grafana/opensearch-datasource/pull/324)
- Backend Migration: Add data links to responses from the backend in [#326](https://github.com/grafana/opensearch-datasource/pull/326)

## 2.14.3

- Update grafana-aws-sdk to 0.22.0 in [#323](https://github.com/grafana/opensearch-datasource/pull/323)

## 2.14.2

- Support time field with nanoseconds by Christian Norbert Menges <christian.norbert.menges@sap.com> in [#321](https://github.com/grafana/opensearch-datasource/pull/321)
- Refactor tests to remove Enzyme and use react-testing-library in [#319](https://github.com/grafana/opensearch-datasource/pull/319)

## 2.14.1

- Upgrade Grafana dependencies and create-plugin config in [#315](https://github.com/grafana/opensearch-datasource/pull/315)

## 2.14.0

- Backend refactor and clean by @fridgepoet in [#283](https://github.com/grafana/opensearch-datasource/pull/283)
- Backend: Add trace list query building by @fridgepoet in [#284](https://github.com/grafana/opensearch-datasource/pull/284)
- Migrate to create-plugin and support node 18 by @kevinwcyu in [#286](https://github.com/grafana/opensearch-datasource/pull/286)
- PPL: Execute Explore PPL Table format queries through the backend by @iwysiu in [#289](https://github.com/grafana/opensearch-datasource/pull/289)
- Bump semver from 7.3.7 to 7.5.2 by @dependabot in [#292](https://github.com/grafana/opensearch-datasource/pull/292)
- Bump go.opentelemetry.io/contrib/instrumentation/net/http/httptrace/otelhttptrace from 0.37.0 to 0.44.0 by @dependabot in [#293](https://github.com/grafana/opensearch-datasource/pull/293)
- Bump @babel/traverse from 7.18.6 to 7.23.2 by @dependabot in [#297](https://github.com/grafana/opensearch-datasource/pull/297)
- Backend: Refactor trace spans (query building + response processing) by @idastambuk in [#257](https://github.com/grafana/opensearch-datasource/pull/257)
- Refactor Response Parser by @sarahzinger in [#309](https://github.com/grafana/opensearch-datasource/pull/309)
- Upgrade dependencies by @fridgepoet in [#307](https://github.com/grafana/opensearch-datasource/pull/307)
- All trace list requests go through backend by @sarahzinger in [#310](https://github.com/grafana/opensearch-datasource/pull/310)
- Use github app for issue commands workflow by @katebrenner in [#312](https://github.com/grafana/opensearch-datasource/pull/312)

## 2.13.1

- Backend: Fix Lucene logs so it only uses date_histogram by @fridgepoet in #277
- Backend: Remove \_doc from sort array in query building, Remove limit from response processing by @fridgepoet in #278

## 2.13.0

- [Explore] Migrate Lucene metric queries to the backend by @fridgepoet as part of https://github.com/grafana/opensearch-datasource/issues/197
  - The Lucene metric query type has been refactored to execute through the backend in the **Explore view only**. Existing Lucene metric queries in Dashboards are unchanged and execute through the frontend. Please report any anomalies observed in Explore by [reporting an issue](https://github.com/grafana/opensearch-datasource/issues/new?assignees=&labels=datasource%2FOpenSearch%2Ctype%2Fbug&projects=&template=bug_report.md).

## 2.12.0

- Get filter values with correct time range (requires Grafana 10.2.x) by @iwysiu in https://github.com/grafana/opensearch-datasource/pull/265
- Backend (alerting/expressions only) Lucene metrics: Parse MinDocCount as int or string by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/268
- Backend (alerting/expressions only) Lucene metrics: Fix replacement of \_term to \_key in terms order by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/270
- Backend (alerting/expressions only) Lucene metrics: Remove "size":500 from backend processTimeSeriesQuery by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/269

## 2.11.0

- [Explore] Migrate PPL log queries to the backend by @kevinwcyu in https://github.com/grafana/opensearch-datasource/pull/259
  - The PPL Logs query type has been refactored to execute through the backend in the **Explore view only**. Existing PPL Logs queries in Dashboards are unchanged and execute through the frontend. Please report any anomalies observed in Explore by [reporting an issue](https://github.com/grafana/opensearch-datasource/issues/new?assignees=&labels=datasource%2FOpenSearch%2Ctype%2Fbug&projects=&template=bug_report.md).

## 2.10.2

- Dependencies update

## 2.10.1

- Backend: Refactor http client so that it is reused

## 2.10.0

- [Explore] Migrate Lucene log queries to the backend by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/228
  - The Lucene Logs query type has been refactored to execute through the backend in the **Explore view only**. Existing Lucene Logs queries in Dashboards are unchanged and execute through the frontend. Please report any anomalies observed in Explore by [reporting an issue](https://github.com/grafana/opensearch-datasource/issues/new?assignees=&labels=datasource%2FOpenSearch%2Ctype%2Fbug&projects=&template=bug_report.md).
- Apply ad-hoc filters to PPL queries before sending it to the backend by @kevinwcyu in https://github.com/grafana/opensearch-datasource/pull/244

## 2.9.1

- upgrade @grafana/aws-sdk to fix bug in temp credentials

## 2.9.0

- Update grafana-aws-sdk to v0.19.1 to add `il-central-1` to the opt-in region list

## 2.8.3

- Fix: convert ad-hoc timestamp filters to UTC for PPL queries in https://github.com/grafana/opensearch-datasource/pull/237

## 2.8.2

- Add ad hoc filters before sending Lucene queries to backend by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/225

## 2.8.1

- Fix template variable interpolation of queries going to the backend by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/220

## 2.8.0

- Fix: Take into account raw_data query's Size and Order by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/210
- Backend: Default to timeField if no field is specified in date histogram aggregation by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/215
- Backend: Change query sort to respect sort order by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/211
- Backend: Add raw_document query support by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/214

## v2.7.1

- Dependency update

## v2.7.0

- Add raw_data query support to backend by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/203

## v2.6.2

- Backend: Convert tables to data frames by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/186
- Refactor PPL and Lucene time series response processing to return DataFrames by @idastambuk in https://github.com/grafana/opensearch-datasource/pull/188
- Backend: Use int64 type instead of string for from/to date times by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/191

## v2.6.1

- Backend: Fix SigV4 when creating client by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/183

## v2.6.0

- Ability to select order (Desc/Asc) for "raw data" metrics aggregations by @lvta0909 in https://github.com/grafana/opensearch-datasource/pull/88
- Backend: Set field.Config.DisplayNameFromDS instead of frame.name by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/180

## v2.5.1

- Fix backend pipeline aggregation query parsing and data frame building in https://github.com/grafana/opensearch-datasource/pull/168

## v2.5.0

### Features and Enhancements:

- OpenSearch version detection added [#120](https://github.com/grafana/opensearch-datasource/issues/120)

### Bug Fixes:

- Fix query editor misalignment (#163)
- Fix use case when a panel has queries of different types (#141)

## v2.4.1

### Bug Fixes:

- Security: Upgrade Go in build process to 1.20.4
- Update grafana-plugin-sdk-go version to 0.161.0

## v2.4.0

### Features and Enhancements:

- Support for Trace Analytics [#122](https://github.com/grafana/opensearch-datasource/pull/122), @idastambuk, @katebrenner, @iwysiu, @sarahzinger

### Bug Fixes:

- Update Backend Dependencies [#148](https://github.com/grafana/opensearch-datasource/pull/148), @fridgepoet
- Fix view of nested array field in table column [#128](https://github.com/grafana/opensearch-datasource/pull/128), [@z0h3](https://github.com/z0h3)

## v2.3.0

- Add 'Use time range' option, skip date type field validation by @z0h3 in https://github.com/grafana/opensearch-datasource/pull/125
- Create httpClient with grafana-plugin-sdk-go methods by @fridgepoet in https://github.com/grafana/opensearch-datasource/pull/118

## v2.2.0

- Fix moving_avg modes to correctly parse coefficients as floats (`alpha`, `beta`, and `gamma`) (#99)
- Use grafana-aws-sdk v0.12.0 to update opt-in regions list (#102)

## v2.1.0

### Enhancements

- Add option to query OpenSearch serverless (#92)

## v2.0.4

### Bug fixes

- Backend: Fix index being read from the wrong place (#80)

## v2.0.3

### Bug fixes

- Fixed missing custom headers (#73)

## v2.0.2

### Enhancements

- Upgrade of `grafana-aws-skd` to `0.11.0` (#69)

## v2.0.1

### Bug fixes

- Fixed timestamps in the backend being handled wrong (#31)
- Fixed timestamps in the frontend being assumed as local, whereas they should be UTC (#21, #66)

## v2.0.0

### Features and enhancements

- Upgrade of `@grafana/data`, `@grafana/ui`, `@grafana/runtime`, `@grafana/toolkit` to 9.0.2 (#46)

### Breaking Changes

- Use `SIGV4ConnectionConfig` from `@grafana/ui` (#48)

## v1.2.0

### Features and enhancements

- Upgrade of `@grafana/data`, `@grafana/ui`, `@grafana/runtime`, `@grafana/toolkit` to 8.5.5 (#35, #41)
- Upgrade of further frontend and backend dependencies (#42, #43)

## v1.1.2

### Bug fixes

- Improve error handling
- Fix alias pattern not being correctly handled by Query Editor

## v1.1.0

### New features

- Add support for Elasticsearch databases (2f9e802)

## v1.0.0

- First Release
