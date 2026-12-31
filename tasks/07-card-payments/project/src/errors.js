export class Refused extends Error {
  name = 'Refused';
}

// The provider did not give a clear answer, however often we asked.
export class Unclear extends Error {
  name = 'Unclear';
}
