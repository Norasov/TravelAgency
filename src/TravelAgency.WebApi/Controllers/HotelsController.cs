using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.Hotels;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Справочник отелей.</summary>
[Route("api/v1/hotels")]
public class HotelsController(IHotelService service)
    : DictionaryControllerBase<HotelListItemDto, HotelDto, CreateHotelDto, UpdateHotelDto>(service);
