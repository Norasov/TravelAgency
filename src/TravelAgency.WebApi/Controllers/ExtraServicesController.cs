using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.ExtraServices;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Дополнительные услуги.</summary>
[Route("api/v1/extra-services")]
public class ExtraServicesController(IExtraServiceService service)
    : DictionaryControllerBase<ExtraServiceListItemDto, ExtraServiceDto, CreateExtraServiceDto, UpdateExtraServiceDto>(service);
