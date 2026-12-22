# Formula mitigation verification results

| Application | Version | Format | Mitigation | Case | Field | Source | Visible | Judgment |
|---|---|---|---|---|---|---|---|---|
| Excel | 2608 | TSV | Off | equals | title | =SUM(1,1) | 2 | formula-evaluated |
| Excel | 2608 | TSV | Off | equals | url | =https://example.com/1 | =https://example.com/1 | literal-text |
| Excel | 2608 | TSV | Off | plus | title | +SUM(1,1) | 2 | formula-evaluated |
| Excel | 2608 | TSV | Off | plus | url | +https://example.com/1 | +https://example.com/1 | literal-text |
| Excel | 2608 | TSV | Off | minus | title | -SUM(1,1) | -2 | formula-evaluated |
| Excel | 2608 | TSV | Off | minus | url | -https://example.com/1 | -https://example.com/1 | literal-text |
| Excel | 2608 | TSV | Off | at | title | @SUM(1,1) | 2 | formula-evaluated |
| Excel | 2608 | TSV | Off | at | url | @https://example.com/1 | @https://example.com/1 | literal-text |
| Excel | 2608 | TSV | Off | tab | title | 	Title | 	Title | literal-text |
| Excel | 2608 | TSV | Off | tab | url | 	https://example.com/1 | 	https://example.com/1 | literal-text |
| Excel | 2608 | TSV | Off | carriage | title | \rTitle | \nTitle | other |
| Excel | 2608 | TSV | Off | carriage | url | \rhttps://example.com/1 | \nhttps://example.com/1 | other |
| Excel | 2608 | TSV | Off | normal | title | Example title | Example title | literal-text |
| Excel | 2608 | TSV | Off | normal | url | https://example.com/1 | https://example.com/1 | literal-text |
| Excel | 2608 | CSV | Off | equals | title | =SUM(1,1) | 2 | formula-evaluated |
| Excel | 2608 | CSV | Off | equals | url | =https://example.com/1 | =https://example.com/1 | literal-text |
| Excel | 2608 | CSV | Off | plus | title | +SUM(1,1) | 2 | formula-evaluated |
| Excel | 2608 | CSV | Off | plus | url | +https://example.com/1 | +https://example.com/1 | literal-text |
| Excel | 2608 | CSV | Off | minus | title | -SUM(1,1) | -2 | formula-evaluated |
| Excel | 2608 | CSV | Off | minus | url | -https://example.com/1 | -https://example.com/1 | literal-text |
| Excel | 2608 | CSV | Off | at | title | @SUM(1,1) | 2 | formula-evaluated |
| Excel | 2608 | CSV | Off | at | url | @https://example.com/1 | @https://example.com/1 | literal-text |
| Excel | 2608 | CSV | Off | tab | title | 	Title | 	Title | literal-text |
| Excel | 2608 | CSV | Off | tab | url | 	https://example.com/1 | 	https://example.com/1 | literal-text |
| Excel | 2608 | CSV | Off | carriage | title | \rTitle | \nTitle | other |
| Excel | 2608 | CSV | Off | carriage | url | \rhttps://example.com/1 | \nhttps://example.com/1 | other |
| Excel | 2608 | CSV | Off | normal | title | Example title | Example title | literal-text |
| Excel | 2608 | CSV | Off | normal | url | https://example.com/1 | https://example.com/1 | literal-text |
| Excel | 2608 | TSV | On | equals | title | =SUM(1,1) | '=SUM(1,1) | apostrophe-visible |
| Excel | 2608 | TSV | On | equals | url | =https://example.com/1 | '=https://example.com/1 | apostrophe-visible |
| Excel | 2608 | TSV | On | plus | title | +SUM(1,1) | '+SUM(1,1) | apostrophe-visible |
| Excel | 2608 | TSV | On | plus | url | +https://example.com/1 | '+https://example.com/1 | apostrophe-visible |
| Excel | 2608 | TSV | On | minus | title | -SUM(1,1) | '-SUM(1,1) | apostrophe-visible |
| Excel | 2608 | TSV | On | minus | url | -https://example.com/1 | '-https://example.com/1 | apostrophe-visible |
| Excel | 2608 | TSV | On | at | title | @SUM(1,1) | '@SUM(1,1) | apostrophe-visible |
| Excel | 2608 | TSV | On | at | url | @https://example.com/1 | '@https://example.com/1 | apostrophe-visible |
| Excel | 2608 | TSV | On | tab | title | 	Title | '	Title | apostrophe-visible |
| Excel | 2608 | TSV | On | tab | url | 	https://example.com/1 | '	https://example.com/1 | apostrophe-visible |
| Excel | 2608 | TSV | On | carriage | title | \rTitle | '\nTitle | apostrophe-visible |
| Excel | 2608 | TSV | On | carriage | url | \rhttps://example.com/1 | '\nhttps://example.com/1 | apostrophe-visible |
| Excel | 2608 | TSV | On | normal | title | Example title | Example title | literal-text |
| Excel | 2608 | TSV | On | normal | url | https://example.com/1 | https://example.com/1 | literal-text |
| Excel | 2608 | CSV | On | equals | title | =SUM(1,1) | '=SUM(1,1) | apostrophe-visible |
| Excel | 2608 | CSV | On | equals | url | =https://example.com/1 | '=https://example.com/1 | apostrophe-visible |
| Excel | 2608 | CSV | On | plus | title | +SUM(1,1) | '+SUM(1,1) | apostrophe-visible |
| Excel | 2608 | CSV | On | plus | url | +https://example.com/1 | '+https://example.com/1 | apostrophe-visible |
| Excel | 2608 | CSV | On | minus | title | -SUM(1,1) | '-SUM(1,1) | apostrophe-visible |
| Excel | 2608 | CSV | On | minus | url | -https://example.com/1 | '-https://example.com/1 | apostrophe-visible |
| Excel | 2608 | CSV | On | at | title | @SUM(1,1) | '@SUM(1,1) | apostrophe-visible |
| Excel | 2608 | CSV | On | at | url | @https://example.com/1 | '@https://example.com/1 | apostrophe-visible |
| Excel | 2608 | CSV | On | tab | title | 	Title | '	Title | apostrophe-visible |
| Excel | 2608 | CSV | On | tab | url | 	https://example.com/1 | '	https://example.com/1 | apostrophe-visible |
| Excel | 2608 | CSV | On | carriage | title | \rTitle | '\nTitle | apostrophe-visible |
| Excel | 2608 | CSV | On | carriage | url | \rhttps://example.com/1 | '\nhttps://example.com/1 | apostrophe-visible |
| Excel | 2608 | CSV | On | normal | title | Example title | Example title | literal-text |
| Excel | 2608 | CSV | On | normal | url | https://example.com/1 | https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | Off | equals | title | =SUM(1,1) | 2 | formula-evaluated |
| Google Sheets | tested at 2026/12/23 | TSV | Off | equals | url | =https://example.com/1 | #ERROR! | formula-evaluated |
| Google Sheets | tested at 2026/12/23 | TSV | Off | plus | title | +SUM(1,1) | 2 | formula-evaluated |
| Google Sheets | tested at 2026/12/23 | TSV | Off | plus | url | +https://example.com/1 | #ERROR! | formula-evaluated |
| Google Sheets | tested at 2026/12/23 | TSV | Off | minus | title | -SUM(1,1) | -SUM(1,1) | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | Off | minus | url | -https://example.com/1 | -https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | Off | at | title | @SUM(1,1) | @SUM(1,1) | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | Off | at | url | @https://example.com/1 | @https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | Off | tab | title | 	Title | 	Title | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | Off | tab | url | 	https://example.com/1 | 	https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | Off | carriage | title | \rTitle | \nTitle | other |
| Google Sheets | tested at 2026/12/23 | TSV | Off | carriage | url | \rhttps://example.com/1 | \nhttps://example.com/1 | other |
| Google Sheets | tested at 2026/12/23 | TSV | Off | normal | title | Example title | Example title | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | Off | normal | url | https://example.com/1 | https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | On | equals | title | =SUM(1,1) | =SUM(1,1) | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | equals | url | =https://example.com/1 | =https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | plus | title | +SUM(1,1) | +SUM(1,1) | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | plus | url | +https://example.com/1 | +https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | minus | title | -SUM(1,1) | -SUM(1,1) | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | minus | url | -https://example.com/1 | -https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | at | title | @SUM(1,1) | @SUM(1,1) | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | at | url | @https://example.com/1 | @https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | tab | title | 	Title | 	Title | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | tab | url | 	https://example.com/1 | 	https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | TSV | On | carriage | title | \rTitle | \nTitle | other |
| Google Sheets | tested at 2026/12/23 | TSV | On | carriage | url | \rhttps://example.com/1 | \nhttps://example.com/1 | other |
| Google Sheets | tested at 2026/12/23 | TSV | On | normal | title | Example title | Example title | literal-text |
| Google Sheets | tested at 2026/12/23 | TSV | On | normal | url | https://example.com/1 | https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | Off | equals | title | =SUM(1,1) | 2 | formula-evaluated |
| Google Sheets | tested at 2026/12/23 | CSV | Off | equals | url | =https://example.com/1 | #ERROR! | formula-evaluated |
| Google Sheets | tested at 2026/12/23 | CSV | Off | plus | title | +SUM(1,1) | +SUM(1,1) | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | Off | plus | url | +https://example.com/1 | +https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | Off | minus | title | -SUM(1,1) | -SUM(1,1) | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | Off | minus | url | -https://example.com/1 | -https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | Off | at | title | @SUM(1,1) | @SUM(1,1) | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | Off | at | url | @https://example.com/1 | @https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | Off | tab | title | 	Title | Title | other |
| Google Sheets | tested at 2026/12/23 | CSV | Off | tab | url | 	https://example.com/1 | https://example.com/1 | other |
| Google Sheets | tested at 2026/12/23 | CSV | Off | carriage | title | \rTitle | \nTitle | other |
| Google Sheets | tested at 2026/12/23 | CSV | Off | carriage | url | \rhttps://example.com/1 | \nhttps://example.com/1 | other |
| Google Sheets | tested at 2026/12/23 | CSV | Off | normal | title | Example title | Example title | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | Off | normal | url | https://example.com/1 | https://example.com/1 | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | On | equals | title | =SUM(1,1) | =SUM(1,1) | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | equals | url | =https://example.com/1 | =https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | plus | title | +SUM(1,1) | +SUM(1,1) | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | plus | url | +https://example.com/1 | +https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | minus | title | -SUM(1,1) | -SUM(1,1) | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | minus | url | -https://example.com/1 | -https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | at | title | @SUM(1,1) | @SUM(1,1) | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | at | url | @https://example.com/1 | @https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | tab | title | 	Title | 	Title | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | tab | url | 	https://example.com/1 | 	https://example.com/1 | apostrophe-hidden |
| Google Sheets | tested at 2026/12/23 | CSV | On | carriage | title | \rTitle | \nTitle | other |
| Google Sheets | tested at 2026/12/23 | CSV | On | carriage | url | \rhttps://example.com/1 | \nhttps://example.com/1 | other |
| Google Sheets | tested at 2026/12/23 | CSV | On | normal | title | Example title | Example title | literal-text |
| Google Sheets | tested at 2026/12/23 | CSV | On | normal | url | https://example.com/1 | https://example.com/1 | literal-text |
