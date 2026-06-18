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

	documentationUrl = 'https://docs.n8n.io/integrations/builtin/';

	properties: INodeProperties[] = [
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: '',
			placeholder: 'http://SIZIN_SERVER/SIZIN_BAZA/hs/api',
			description:
				'1C serverin tam URL ünvanı. Format: http://{server}/{baza_adı}/hs/api',
		},
		{
			displayName: 'İstifadəçi Adı',
			name: 'user',
			type: 'string',
			default: '',
			description: '1C serverinə giriş üçün istifadəçi adı',
		},
		{
			displayName: 'Şifrə',
			name: 'password',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
			description: '1C serverinə giriş üçün şifrə. Production mühitdə boş qoymayın.',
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
