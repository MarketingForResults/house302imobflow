# Revisão de cadastros e segurança

# Padronização de todos os modelos — 17 de dezembro de 2026
- [x] Conferir os campos dos sete modelos cadastrados e aplicar validação compartilhada a todas as modalidades.
- [x] Impedir geração com campos sem dados ou inválidos, orientar a criação e manter cláusulas e documentos anteriores intactos.
- [x] Testar as regras e conferir todos os modelos na tela — sete modelos conferidos; modelo temporário removido.

# Reutilização dos modelos — 17 de dezembro de 2026
- [x] Testar criação, gravação e reabertura de um modelo com texto fixo e campos variáveis; corrigir atualização da lista e dos modelos disponíveis para geração.
- [x] Gerar e conferir dois PDFs com o mesmo modelo e seleções diferentes, preservando o texto padrão e o modelo original.
- [x] Conferir os campos dos modelos ativos e remover somente os registros de teste criados nesta verificação — nenhum registro de teste remanescente.
- [x] Conferir importação, consulta, download, assinatura e homologação por leitura; testar importação de TXT e corrigir sugestões de campos sem papel identificado. Consulta e envio usam o conteúdo já gerado, sem reaplicar alterações posteriores do modelo.

# Preenchimento do laudo — 17 de dezembro de 2026
- [x] Conferir o modelo salvo e distinguir textos fixos de campos automáticos.
- [x] Carregar todos os campos do imóvel e informar campos automáticos sem dados na pré-visualização.
- [x] Validar a troca dos cadastros na tela e os testes de preenchimento — 35 testes passaram; modelo real conferido sem salvar documentos.
- [x] Normalizar os trechos fixos do modelo de vistoria com os dados selecionados — modelo residencial atualizado e conferido na tela com proprietário, inquilino, imóvel e pareceres; documentos anteriores preservados.

- [x] Reproduzir a falha e sincronizar os campos ausentes dos cadastros e vistorias.
- [x] Corrigir gravações inconsistentes e revisar o acesso aos dados pessoais.
- [x] Aplicar a atualização de segurança dos pacotes indicada pela plataforma.
- [x] Validar cadastro, edição e consulta com uma conta de teste.
- [x] Revisar o resultado da análise aprofundada de segurança — concluída com 7 erros, 19 alertas e 1 informação; os novos achados ainda não foram corrigidos.
# Agendamento complementar de vistorias
- [x] Criar agenda independente de vistorias e solicitações com acesso por vínculo.
- [x] Integrar agenda na aba Vistorias e nos portais de proprietários e inquilinos.
- [x] Acrescentar lembretes no sistema e validar agendamento, consulta e permissões — administrador agendou pela tela; corretor confirmou solicitação e agendou venda; inquilino e proprietário solicitaram pelo portal e foram impedidos de confirmar diretamente; calendário exportado com alarme; 14 testes passaram. Registros de teste removidos.

# Correção dos 26 achados selecionados
- [x] Restringir no banco descontos, homologação, pareceres, disponibilidade de parceiros, assinaturas e funções de parcelas e papéis.
- [x] Proteger índices econômicos, usuários bloqueados, convites, signatários, documentação e exportações.
- [x] Autenticar o retorno da Autentique — sem a chave compartilhada, o recebimento fica bloqueado; configuração do serviço foi recusada pelo usuário.
- [x] Desativar WordPress por autorização do usuário: envios e reativação bloqueados, conexões existentes desativadas e credenciais locais removidas.
- [x] Testar os bloqueios e atualizar somente os achados selecionados — 29 testes automatizados passaram; permissões verificadas com administrador, corretor, inquilino e visitante; planilha baixada e documentação master conferidas na tela; 25 achados marcados como corrigidos. Registros de teste identificados foram removidos.

# Migrations pendentes — 16 de dezembro de 2026
- [x] Comparar migrations do projeto com o histórico e a estrutura do banco — histórico Drizzle consistente; migrations antigas já incorporadas foram conferidas por seus objetos, sem reaplicar regras superadas.
- [x] Aplicar alterações ausentes de documentos, backups, portais e laudos preservando as proteções existentes — estados de documento, agenda de backup desativada, vencimentos até dia 31, liberação de laudo e vínculos de portal aplicados; pareceres finais protegidos por trigger separado.
- [x] Galeria pública de vistorias não aplicada por decisão da House 302 — fotos e endereço permanecem restritos; a migration `inspection_images_public_read` não deve ser aplicada sem nova autorização explícita.
- [x] Conferir a estrutura aplicada e testar as permissões preservadas — 31 testes passaram; backups e vistorias carregaram com sessão autenticada e sem erros de execução; verificações de estrutura registradas em tests/pending-migrations.schema.sql.

# Experiência da galeria de imagens
- [x] Conferir a página do link e manter as restrições de acesso existentes.
- [x] Apresentar fotos em carrossel, com ampliação e fechamento, e vídeos em seção separada.
- [x] Conferir a interação na tela — 50 fotos reais, setas, miniaturas, ampliação e fechamento em computador e celular; seção de vídeo validada com dado simulado, pois IMB-00007 não possui vídeo cadastrado.
