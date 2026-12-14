# Catálogo REST da Rauzee

Extraído em 13/12/2026 da [especificação oficial](https://api.rauzee.com/docs/api), OpenAPI 3.1.0, versão 0.0.1. São 107 operações em 76 caminhos. Consulte o [mapa da esteira](rauzee-esteira.md) para o recorte do Hub.

Acrescente cada caminho à base `https://api.rauzee.com/api/integration`. Valores entre chaves são parâmetros de caminho. Na coluna de consulta, `*` indica obrigatório. O corpo aponta para o esquema publicado. Os códigos HTTP são os declarados pela API. A lista inclui operações de escrita apenas para referência.

## banker

Método | Caminho | Operação | Consulta | Corpo | HTTP
---|---|---|---|---|---
GET | `/banker/banks` | Listar bancos | — | — | 200, 401
GET | `/banker/brokers` | Listar corretores | — | — | 200, 401, 403
POST | `/banker/credits` | Enviar proposta de crédito | — | StoreCreditRequest | 200, 400, 401, 404, 422
GET | `/banker/credits/{credit}/comments` | Listar comentários da proposta | — | — | 200, 401, 403, 404
POST | `/banker/credits/{credit}/comments` | Adicionar comentário à proposta | — | StoreCreditCommentRequest | 201, 400, 401, 403, 404, 422
PUT | `/banker/credits/{credit}/comments/{comment}` | Editar comentário da proposta | — | UpdateCreditCommentRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/credits/{credit}/comments/{comment}` | Excluir comentário da proposta | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/credits/{credit}/comments/{comment}/pin` | Fixar ou desafixar comentário | — | — | 200, 400, 401, 403, 404, 422
GET | `/banker/credits/{credit}/pendencies` | Listar pendências da proposta | — | — | 200, 401, 404
POST | `/banker/credits/{credit}/pendencies` | Adicionar pendência à proposta | — | StoreCreditPendencyRequest | 201, 400, 401, 403, 404, 422
PUT | `/banker/credits/{credit}/pendencies/{pendency}` | Editar pendência da proposta | — | UpdateCreditPendencyRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/credits/{credit}/pendencies/{pendency}` | Excluir pendência da proposta | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/credits/{credit}/pendencies/{pendency}/pin` | Fixar ou desafixar pendência | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/credits/{credit}/pendencies/{pendency}/status` | Alterar situação da pendência | — | UpdateStatusCreditPendencyRequest | 200, 400, 401, 403, 404, 422
GET | `/banker/dashboard` | Exibir dashboard | — | — | 200, 401
GET | `/banker/engineerings/{engineering}/comments` | Listar comentários da engenharia | — | — | 200, 401, 403, 404
POST | `/banker/engineerings/{engineering}/comments` | Adicionar comentário à engenharia | — | StoreEngineeringCommentRequest | 201, 400, 401, 403, 404, 422
PUT | `/banker/engineerings/{engineering}/comments/{comment}` | Editar comentário da engenharia | — | UpdateEngineeringCommentRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/engineerings/{engineering}/comments/{comment}` | Excluir comentário da engenharia | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/engineerings/{engineering}/comments/{comment}/pin` | Fixar ou desafixar comentário | — | — | 200, 400, 401, 403, 404, 422
GET | `/banker/engineerings/{engineering}/pendencies` | Listar pendências da engenharia | — | — | 200, 401, 403, 404
POST | `/banker/engineerings/{engineering}/pendencies` | Adicionar pendência à engenharia | — | StoreEngineeringPendencyRequest | 201, 400, 401, 403, 404, 422
PUT | `/banker/engineerings/{engineering}/pendencies/{pendency}` | Editar pendência da engenharia | — | UpdateEngineeringPendencyRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/engineerings/{engineering}/pendencies/{pendency}` | Excluir pendência da engenharia | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/engineerings/{engineering}/pendencies/{pendency}/pin` | Fixar ou desafixar pendência | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/engineerings/{engineering}/pendencies/{pendency}/status` | Alterar situação da pendência | — | UpdateStatusEngineeringPendencyRequest | 200, 400, 401, 403, 404, 422
GET | `/banker/estates` | Listar imobiliárias | — | — | 200, 401, 403
POST | `/banker/kanban/leads` | Enviar leads para um kanban | `kanban_id`*, `kanban_step_id` | App.Http.Requests.Api.Banker.Integration.StoreBatchLeadRequest | 200, 400, 401, 404, 422, 500
GET | `/banker/leads` | Listar leads | — | — | 200, 401
PUT | `/banker/leads/{lead}` | Atualizar lead | — | App.Http.Requests.Api.Banker.Integration.UpdateLeadRequest | 200, 401, 403, 404, 422, 500
GET | `/banker/leads/{lead}` | Exibir um lead | — | — | 200, 401, 404
GET | `/banker/leads/{lead}/comments` | Listar comentários do lead | — | — | 200, 401, 404
POST | `/banker/leads/{lead}/comments` | Adicionar comentário ao lead | — | App.Http.Requests.Banker.StoreLeadCommentRequest | 201, 400, 401, 404, 422
PUT | `/banker/leads/{lead}/comments/{comment}` | Editar comentário do lead | — | App.Http.Requests.Banker.UpdateLeadCommentRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/leads/{lead}/comments/{comment}` | Excluir comentário do lead | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/leads/{lead}/comments/{comment}/pin` | Fixar ou desafixar comentário | — | — | 200, 400, 401, 403, 404, 422
GET | `/banker/leads/{lead}/pendencies` | Listar pendências do lead | — | — | 200, 401, 404
POST | `/banker/leads/{lead}/pendencies` | Adicionar pendência ao lead | — | StoreLeadPendencyRequest | 201, 400, 401, 404, 422
PUT | `/banker/leads/{lead}/pendencies/{pendency}` | Editar pendência do lead | — | UpdateLeadPendencyRequest | 200, 400, 401, 404, 422
DELETE | `/banker/leads/{lead}/pendencies/{pendency}` | Excluir pendência do lead | — | — | 200, 400, 401, 404, 422
PATCH | `/banker/leads/{lead}/pendencies/{pendency}/pin` | Fixar ou desafixar pendência | — | — | 200, 400, 401, 404, 422
PATCH | `/banker/leads/{lead}/pendencies/{pendency}/status` | Alterar situação da pendência | — | UpdateStatusLeadPendencyRequest | 200, 400, 401, 404, 422
GET | `/banker/loans` | Listar processos | — | — | 200, 401
GET | `/banker/loans/{loan}` | Exibir um processo | — | — | 200, 401, 404
GET | `/banker/loans/{loan}/comments` | Listar comentários do processo | — | — | 200, 401, 403, 404
POST | `/banker/loans/{loan}/comments` | Adicionar comentário ao processo | — | Ver especificação | 201, 400, 401, 403, 404, 422
PUT | `/banker/loans/{loan}/comments/{comment}` | Editar comentário do processo | — | UpdateLoanCommentRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/loans/{loan}/comments/{comment}` | Excluir comentário do processo | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/loans/{loan}/comments/{comment}/pin` | Fixar ou desafixar comentário | — | — | 200, 400, 401, 403, 404, 422
GET | `/banker/loans/{loan}/pendencies` | Listar pendências do processo | — | — | 200, 401, 404
POST | `/banker/loans/{loan}/pendencies` | Adicionar pendência ao processo | — | StoreLoanPendencyRequest | 201, 400, 401, 403, 404, 422
PUT | `/banker/loans/{loan}/pendencies/{pendency}` | Editar pendência do processo | — | UpdateLoanPendencyRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/loans/{loan}/pendencies/{pendency}` | Excluir pendência do processo | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/loans/{loan}/pendencies/{pendency}/pin` | Fixar ou desafixar pendência | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/loans/{loan}/pendencies/{pendency}/status` | Alterar situação da pendência | — | UpdateStatusLoanPendencyRequest | 200, 400, 401, 403, 404, 422
GET | `/banker/offices` | Listar escritórios | — | — | 200, 401
GET | `/banker/persons/{person}/comments` | Listar comentários da pessoa | — | — | 200, 401, 403, 404
POST | `/banker/persons/{person}/comments` | Adicionar comentário à pessoa | — | StorePersonCommentRequest | 201, 400, 401, 403, 404, 422
PUT | `/banker/persons/{person}/comments/{comment}` | Editar comentário da pessoa | — | UpdatePersonCommentRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/persons/{person}/comments/{comment}` | Excluir comentário da pessoa | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/persons/{person}/comments/{comment}/pin` | Fixar ou desafixar comentário | — | — | 200, 400, 401, 403, 404, 422
GET | `/banker/persons/{person}/pendencies` | Listar pendências da pessoa | — | — | 200, 401, 403, 404
POST | `/banker/persons/{person}/pendencies` | Adicionar pendência à pessoa | — | StorePersonPendencyRequest | 201, 400, 401, 403, 404, 422
PUT | `/banker/persons/{person}/pendencies/{pendency}` | Editar pendência da pessoa | — | UpdatePersonPendencyRequest | 200, 400, 401, 403, 404, 422
DELETE | `/banker/persons/{person}/pendencies/{pendency}` | Excluir pendência da pessoa | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/persons/{person}/pendencies/{pendency}/pin` | Fixar ou desafixar pendência | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/banker/persons/{person}/pendencies/{pendency}/status` | Alterar situação da pendência | — | UpdateStatusPersonPendencyRequest | 200, 400, 401, 403, 404, 422

## agent

Método | Caminho | Operação | Consulta | Corpo | HTTP
---|---|---|---|---|---
GET | `/agent/credits` | Listar aprovações de crédito | `sort`, `filter[search]`, `filter[status]`, `filter[created_at]`, `filter[to_banker_at]`, `filter[office_id]`, `filter[bank_id]`, `filter[estate_id]`, `filter[broker_id]`, `filter[client_id]`, `page` | — | 200, 401
GET | `/agent/credits/{credit}` | Exibir uma aprovação de crédito | — | — | 200, 401, 403, 404
POST | `/agent/kanban/leads` | Enviar leads para um kanban | `kanban_id`*, `kanban_step_id` | StoreBatchLeadRequest | 200, 401, 422, 500
GET | `/agent/leads` | Listar leads | `kanban_id`, `cpf_cnpj`, `phone`, `email`, `page` | — | 200, 401
GET | `/agent/leads/{lead}` | Exibir um lead | — | — | 200, 401, 404
PUT | `/agent/leads/{lead}` | Atualizar lead | — | UpdateLeadRequest | 200, 401, 404, 422, 500
GET | `/agent/leads/{lead}/comments` | Listar comentários do lead | — | — | 200, 401, 404
POST | `/agent/leads/{lead}/comments` | Adicionar comentário ao lead | — | StoreLeadCommentRequest | 201, 400, 401, 404, 422
PUT | `/agent/leads/{lead}/comments/{comment}` | Editar comentário do lead | — | UpdateLeadCommentRequest | 200, 400, 401, 403, 404, 422
DELETE | `/agent/leads/{lead}/comments/{comment}` | Excluir comentário do lead | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/agent/leads/{lead}/comments/{comment}/pin` | Fixar ou desafixar comentário | — | — | 200, 400, 401, 403, 404, 422
GET | `/agent/leads/{lead}/pendencies` | Listar pendências do lead | — | — | 200, 401, 404
POST | `/agent/leads/{lead}/pendencies` | Adicionar pendência ao lead | — | App.Http.Requests.Agent.StoreLeadPendencyRequest | 201, 400, 401, 404, 422
PUT | `/agent/leads/{lead}/pendencies/{pendency}` | Editar pendência do lead | — | App.Http.Requests.Agent.UpdateLeadPendencyRequest | 200, 400, 401, 404, 422
DELETE | `/agent/leads/{lead}/pendencies/{pendency}` | Excluir pendência do lead | — | — | 200, 400, 401, 404, 422
PATCH | `/agent/leads/{lead}/pendencies/{pendency}/pin` | Fixar ou desafixar pendência | — | — | 200, 400, 401, 404, 422
PATCH | `/agent/leads/{lead}/pendencies/{pendency}/status` | Alterar situação da pendência | — | App.Http.Requests.Agent.UpdateStatusLeadPendencyRequest | 200, 400, 401, 404, 422
GET | `/agent/loans` | Listar processos | `sort`, `filter[search]`, `filter[step]`, `filter[status]`, `filter[validity]`, `filter[created_at]`, `filter[agency_contract_datetime]`, `filter[agency_contract_date]`, `filter[cri_finalized_date]`, `filter[type]`, `filter[office_id]`, `filter[bank_id]`, `filter[agency_id]`, `filter[building_id]`, `filter[estate_id]`, `filter[broker_id]`, `filter[client_id]`, `filter[seller_id]`, `filter[tags]`, `filter[os_pos]`, `filter[agency_contract_signed]`, `filter[conform_status]`, `filter[warranty_status]`, `page` | — | 200, 401
GET | `/agent/loans/{loan}` | Exibir um processo | — | — | 200, 401, 403, 404

## broker

Método | Caminho | Operação | Consulta | Corpo | HTTP
---|---|---|---|---|---
GET | `/broker/credits` | Listar aprovações de crédito | `sort`, `filter[search]`, `filter[status]`, `filter[created_at]`, `filter[to_banker_at]`, `filter[office_id]`, `filter[bank_id]`, `filter[broker_id]`, `filter[client_id]`, `page`, `per_page` | — | 200, 401, 422
GET | `/broker/credits/{credit}` | Exibir uma aprovação de crédito | — | — | 200, 401, 403, 404
POST | `/broker/kanban/leads` | Enviar leads para um kanban | `kanban_id`*, `kanban_step_id` | App.Http.Requests.Api.Broker.Integration.StoreBatchLeadRequest | 200, 401, 422, 500
GET | `/broker/leads` | Listar leads | `kanban_id`, `cpf_cnpj`, `phone`, `email`, `page` | — | 200, 401
GET | `/broker/leads/{lead}` | Exibir um lead | — | — | 200, 401, 404
PUT | `/broker/leads/{lead}` | Atualizar lead | — | App.Http.Requests.Api.Broker.Integration.UpdateLeadRequest | 200, 401, 404, 422, 500
GET | `/broker/leads/{lead}/comments` | Listar comentários do lead | — | — | 200, 401, 404
POST | `/broker/leads/{lead}/comments` | Adicionar comentário ao lead | — | App.Http.Requests.Broker.StoreLeadCommentRequest | 201, 400, 401, 404, 422
PUT | `/broker/leads/{lead}/comments/{comment}` | Editar comentário do lead | — | App.Http.Requests.Broker.UpdateLeadCommentRequest | 200, 400, 401, 403, 404, 422
DELETE | `/broker/leads/{lead}/comments/{comment}` | Excluir comentário do lead | — | — | 200, 400, 401, 403, 404, 422
PATCH | `/broker/leads/{lead}/comments/{comment}/pin` | Fixar ou desafixar comentário | — | — | 200, 400, 401, 403, 404, 422
GET | `/broker/leads/{lead}/pendencies` | Listar pendências do lead | — | — | 200, 401, 404
POST | `/broker/leads/{lead}/pendencies` | Adicionar pendência ao lead | — | App.Http.Requests.Broker.StoreLeadPendencyRequest | 201, 400, 401, 404, 422
PUT | `/broker/leads/{lead}/pendencies/{pendency}` | Editar pendência do lead | — | App.Http.Requests.Broker.UpdateLeadPendencyRequest | 200, 400, 401, 404, 422
DELETE | `/broker/leads/{lead}/pendencies/{pendency}` | Excluir pendência do lead | — | — | 200, 400, 401, 404, 422
PATCH | `/broker/leads/{lead}/pendencies/{pendency}/pin` | Fixar ou desafixar pendência | — | — | 200, 400, 401, 404, 422
PATCH | `/broker/leads/{lead}/pendencies/{pendency}/status` | Alterar situação da pendência | — | App.Http.Requests.Broker.UpdateStatusLeadPendencyRequest | 200, 400, 401, 404, 422
GET | `/broker/loans` | Listar processos | `sort`, `filter[search]`, `filter[step]`, `filter[status]`, `filter[validity]`, `filter[created_at]`, `filter[agency_contract_datetime]`, `filter[agency_contract_date]`, `filter[cri_finalized_date]`, `filter[type]`, `filter[office_id]`, `filter[bank_id]`, `filter[agency_id]`, `filter[building_id]`, `filter[client_id]`, `filter[broker_id]`, `filter[tags]`, `filter[agency_contract_signed]`, `filter[conform_status]`, `filter[warranty_status]`, `page` | — | 200, 401
GET | `/broker/loans/{loan}` | Exibir um processo | — | — | 200, 401, 403, 404

## states

Método | Caminho | Operação | Consulta | Corpo | HTTP
---|---|---|---|---|---
GET | `/states` | Listar estados | — | — | 200
GET | `/states/{state}/cities` | Listar cidades de um estado | — | — | 200
