// Minimal stand-in for the `obsidian` package, which has no runtime entry outside the app.
// Add exports here only as tests need them.
export { default as moment } from 'moment';

export class Notice {
	static messages: string[] = [];
	constructor(public message: string) {
		Notice.messages.push(message);
	}
}
