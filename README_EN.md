# Evaluation Assistant

English | [Simplified Chinese](README.md)

Evaluation Assistant is a WeChat Mini Program for multi-criteria evaluation and decision support. Users can create evaluation projects, define alternatives and criteria, enter raw data, and generate ranked recommendations by combining entropy-weight objective weights with user preference weights.

The project also includes optional AI-assisted features for recommending evaluation criteria, detecting criterion types from Excel imports, and generating result explanations. AI is used only as an input and explanation helper; the final scoring is calculated by the backend evaluation algorithm.

## Features

- Create, view, update, and delete evaluation projects
- Manage alternatives and evaluation criteria
- Support benefit criteria and cost criteria
- Enter evaluation data manually
- Import evaluation matrices from Excel files
- Calculate objective weights with the entropy weight method
- Combine objective weights with user preference weights
- Generate scores, rankings, and recommended alternatives
- Store project history, analysis results, and weight results
- Use built-in example templates
- Use optional AI features for criteria suggestions, criterion type detection, and result explanations

## Tech Stack

| Module | Technology |
| --- | --- |
| Mini Program | Native WeChat Mini Program, Skyline renderer, glass-easel |
| Backend | Node.js, Express |
| Database | SQLite, better-sqlite3 |
| Excel parsing | multer, xlsx |
| AI integration | Backend proxy for DeepSeek-compatible Chat Completions APIs |

## Project Structure

```txt
evaluation-assistant/
├─ backend/                 # Node.js + Express backend service
│  ├─ routes/               # API routes
│  ├─ utils/                # Entropy weight and AI utilities
│  ├─ db.js                 # SQLite initialization and schema
│  ├─ server.js             # Backend entry point, default port 3000
│  ├─ api-key.example.txt   # Example AI API key file
│  └─ package.json
├─ miniprogram/             # WeChat Mini Program source code
│  ├─ pages/                # Pages
│  ├─ components/           # Shared components
│  ├─ utils/api.js          # Request wrapper
│  ├─ app.js
│  └─ app.json
└─ docs/                    # Requirement and API documentation
```

## Requirements

- Node.js 18 or later
- npm
- WeChat Developer Tools
- Windows, macOS, or Linux for the backend service

## Run the Backend

Install dependencies:

```bash
cd backend
npm install
```

Start the service:

```bash
npm start
```

The backend listens on:

```txt
http://localhost:3000
```

The API base URL is:

```txt
http://localhost:3000/api
```

SQLite tables are initialized automatically on startup. The local database file is created at `backend/data.db`.

## Run the Mini Program

1. Open WeChat Developer Tools.
2. Import the `miniprogram/` directory.
3. Make sure the backend service is running on local port `3000`.
4. For local debugging, enable the option that disables domain, web-view, TLS, and HTTPS certificate checks in WeChat Developer Tools.

The Mini Program API base URL is configured in:

```txt
miniprogram/utils/api.js
```

Default value:

```js
const BASE_URL = 'http://localhost:3000/api'
```

For real-device debugging, replace `localhost` with your computer's LAN IP address and make sure the phone and computer are on the same network.

## AI Configuration

The backend AI helper is located at `backend/utils/ai.js`. By default, it uses:

```txt
https://api.deepseek.com/v1
```

There are two ways to configure the API key:

1. Copy `backend/api-key.example.txt` to `backend/api-key.txt` and put your API key in `api-key.txt`.
2. Set the `AI_API_KEY` environment variable.

Optional environment variables:

```txt
AI_API_KEY=your_api_key
AI_API_BASE_URL=https://api.deepseek.com/v1
```

If no API key is configured, core project creation, data entry, Excel import, and entropy weight analysis still work. AI-related endpoints will return configuration errors.

## Evaluation Logic

Evaluation Assistant combines objective entropy weights with user preference weights.

1. Normalize raw values.
2. Treat benefit criteria as larger-is-better and cost criteria as smaller-is-better.
3. Calculate objective criterion weights using the entropy weight method.
4. Normalize user preference weights.
5. Blend both weight sets according to the project's `preference_ratio`.
6. Calculate the final score for each alternative.
7. Sort alternatives by score in descending order.

Weight blending formula:

```txt
final_weight = preference_ratio * user_weight + (1 - preference_ratio) * entropy_weight
```

Where:

- `preference_ratio = 0`: use entropy weights only
- `preference_ratio = 0.5`: use objective and user weights equally
- `preference_ratio = 1`: use user preference weights only

## Main API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/projects` | List projects |
| `POST` | `/api/projects` | Create a project |
| `GET` | `/api/projects/:projectId` | Get project details |
| `PUT` | `/api/projects/:projectId` | Update a project |
| `DELETE` | `/api/projects/:projectId` | Delete a project |
| `GET` | `/api/projects/:projectId/alternatives` | List alternatives |
| `POST` | `/api/projects/:projectId/alternatives` | Add an alternative |
| `POST` | `/api/projects/:projectId/alternatives/batch` | Add alternatives in batch |
| `GET` | `/api/projects/:projectId/criteria` | List criteria |
| `POST` | `/api/projects/:projectId/criteria` | Add a criterion |
| `POST` | `/api/projects/:projectId/criteria/batch` | Add criteria in batch |
| `GET` | `/api/projects/:projectId/values` | Get raw values |
| `POST` | `/api/projects/:projectId/values` | Save raw values |
| `POST` | `/api/import/excel` | Upload and parse an Excel file |
| `POST` | `/api/import/save` | Save an imported Excel project |
| `POST` | `/api/projects/:projectId/analyze` | Run evaluation analysis |
| `GET` | `/api/projects/:projectId/results` | Get analysis results |
| `GET` | `/api/projects/:projectId/full` | Get full project data |
| `GET` | `/api/templates` | List built-in templates |
| `POST` | `/api/templates/:templateId/create` | Create a project from a template |
| `POST` | `/api/ai/generate-criteria` | Generate criteria with AI |
| `POST` | `/api/ai/detect-criteria-types` | Detect criterion types with AI |
| `POST` | `/api/ai/explain-result` | Generate result explanations with AI |
| `GET` | `/api/projects/:projectId/ai-explanation` | Get historical AI explanations |

For more details, see `docs/评价助手_接口文档.md`.

## Typical Workflow

Manual entry:

1. Create an evaluation project.
2. Add alternatives.
3. Add criteria and set criterion types and user weights.
4. Enter raw values for each alternative and criterion.
5. Run the evaluation analysis.
6. Review the recommendation, ranking, weights, and explanation.

Excel import:

1. Upload an Excel file.
2. Let the backend parse alternatives, criteria, and the data matrix.
3. Confirm or adjust criterion types and user weights.
4. Save the imported data as a project.
5. Run the evaluation analysis.
6. Review the analysis results.

Recommended Excel format:

| Alternative | Price | Rating | Battery Life | Weight |
| --- | ---: | ---: | ---: | ---: |
| Headphones A | 199 | 4.6 | 30 | 180 |
| Headphones B | 299 | 4.8 | 40 | 210 |
| Headphones C | 159 | 4.4 | 25 | 160 |

The first row is the header, the first column contains alternative names, and the remaining columns are evaluation criteria.

## FAQ

### The Mini Program cannot reach the backend

Make sure the backend is running and that this URL is accessible:

```txt
http://localhost:3000/api/projects
```

When debugging local APIs in WeChat Developer Tools, disable domain, web-view, TLS, and HTTPS certificate checks.

### A real device cannot access the API

A real device cannot access `localhost` on your computer. Replace the URL in `miniprogram/utils/api.js` with your computer's LAN IP address, for example:

```js
const BASE_URL = 'http://192.168.1.10:3000/api'
```

Also make sure your firewall allows access to port `3000`.

### AI endpoints are unavailable

Check whether `backend/api-key.txt` or `AI_API_KEY` is configured. AI availability does not affect the core evaluation workflow.

## License

This project is licensed under the ISC License.
