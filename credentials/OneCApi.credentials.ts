import type {
	IAuthenticate,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class OneCApi implements ICredentialType {
	name = 'oneCApi';

	displayName = '1C API';

	icon: Icon = { light: 'file:../icons/onec.svg', dark: 'file:../icons/onec.dark.svg' };

	documentationUrl = 'https://github.com/kodyazaz/n8n-nodes-onec#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: '',
			placeholder: 'http://server/base/hs/api',
			description: 'Address of the 1C HTTP service, in the form http://server/base/hs/api',
		},
		{
			displayName: 'User',
			name: 'user',
			type: 'string',
			default: '',
			description: '1C infobase user',
		},
		{
			displayName: 'Password',
			name: 'password',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
			description: 'Password of the 1C user. Do not leave it empty in production.',
		},
	];

	authenticate: IAuthenticate = async (credentials, requestOptions) => {
		const user = credentials.user as string;
		const password = (credentials.password as string) || '';
		const token = Buffer.from(`${user}:${password}`).toString('base64');

		const newRequestOptions = {
			...requestOptions,
			headers: {
				...requestOptions.headers,
				Authorization: `Basic ${token}`,
			},
		};

		return newRequestOptions;
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials?.baseUrl}}',
			url: '/GetMetadata',
			method: 'GET',
		},
	};
}
