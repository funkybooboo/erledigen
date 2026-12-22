/**
 * Generates the OpenAPI 3.1 document from the registry.
 *
 * All schema and path imports here are for their side effects (registration).
 * The module system ensures each is only evaluated once.
 */

import { OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { dump as yamlDump } from 'js-yaml';
import { APP_VERSION } from '../version';
// Side-effect imports: register all schemas and paths
import './schemas/common';
import './schemas/task';
import './schemas/project';
import './schemas/someday-list';
import './schemas/someday-tab';
import './schemas/holiday';
import './schemas/day-note';
import './schemas/recurring-task';
import './schemas/tag';
import './schemas/user-preferences';
import './schemas/export';
import './schemas/import';
import './paths/health';
import './paths/task';
import './paths/someday-list';
import './paths/someday-tab';
import './paths/holiday';
import './paths/day-note';
import './paths/project';
import './paths/recurring-task';
import './paths/tag';
import './paths/user-preferences';
import './paths/meta';
import './paths/export';
import './paths/import';
import { registry } from './registry';

let cachedSpec: ReturnType<OpenApiGeneratorV31['generateDocument']> | null = null;
let cachedYaml: string | null = null;

function buildSpec() {
    if (cachedSpec) return;
    const generator = new OpenApiGeneratorV31(registry.definitions);
    cachedSpec = generator.generateDocument({
        openapi: '3.1.0',
        info: {
            title: 'Erledigen Task API',
            version: APP_VERSION,
            description:
                'REST API for the Erledigen task manager. Designed to be curl-friendly:\n' +
                'requests without `Accept: application/json` return plain-text responses\n' +
                'on list endpoints.',
        },
        servers: [{ url: 'http://localhost:4000', description: 'Local development' }],
    });
    cachedYaml = yamlDump(cachedSpec, { indent: 2 });
}

/** Returns the OpenAPI spec as a plain object. */
export function getOpenApiJson(): object {
    buildSpec();
    return cachedSpec as object;
}

/** Returns the OpenAPI spec serialized as YAML. */
export function getOpenApiYaml(): string {
    buildSpec();
    return cachedYaml as string;
}
