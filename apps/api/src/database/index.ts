import { ApiToken } from '../modules/api-token/api-token.model.js';
import { OAuthClient } from '../modules/oauth/oauth-client.model.js';
import { Session } from '../modules/auth/session.model.js';
import { UserIdentity } from '../modules/auth/user-identity.model.js';
import { User } from '../modules/auth/user.model.js';
import { Company } from '../modules/company/company.model.js';
import { VacancyContact } from '../modules/contact/contact.model.js';
import { VacancyFile } from '../modules/file/file.model.js';
import { VacancyNote } from '../modules/note/note.model.js';
import { Stage } from '../modules/stage/stage.model.js';
import { VacancyEvent } from '../modules/timeline/timeline.model.js';
import { Vacancy } from '../modules/vacancy/vacancy.model.js';
import { sequelize } from './sequelize.js';

// Sequelize cannot declare composite foreign keys: the real ones live in the migrations.
Vacancy.belongsTo(Company, { as: 'company', foreignKey: 'companyId', constraints: false });

export {
  ApiToken,
  Company,
  OAuthClient,
  sequelize,
  Session,
  Stage,
  User,
  UserIdentity,
  Vacancy,
  VacancyContact,
  VacancyEvent,
  VacancyFile,
  VacancyNote,
};
