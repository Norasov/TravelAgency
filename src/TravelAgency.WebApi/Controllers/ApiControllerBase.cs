using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Common.Responses;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Базовый контроллер: только передаёт конверт сервиса с его кодом (7.1).</summary>
[ApiController]
[Produces("application/json")]
public abstract class ApiControllerBase : ControllerBase
{
    protected ObjectResult Reply<T>(GenericResponse<T> result) => StatusCode(result.Code, result);
}
