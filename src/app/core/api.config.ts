// A API backend corre por omissão em localhost:8000. Altere este valor se estiver noutro host.

import { environment } from "../../environments/environment";

export const API_BASE_URL =  environment.apiBaseUrl;
